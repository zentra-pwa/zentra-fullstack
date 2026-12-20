# Zentra

## Estado del proyecto

- **Implementado (backend):** autenticación, sesiones, invitación de empleados y restablecimiento de cuenta (ver [Autenticación del backend](#autenticación-del-backend)); límite de intentos por IP y cabeceras de seguridad con `helmet`; alta masiva de empleados desde Excel (ver [Alta masiva de empleados desde Excel](#alta-masiva-de-empleados-desde-excel)).
- **Frontend:** React + Vite + Tailwind con React Router v8 (ver [`frontend/README.md`](frontend/README.md)). Hay pantallas de cuenta (activar cuenta, recuperar y restablecer contraseña) y una página 404; aún no hay login ni pantallas de negocio, tampoco para la importación de empleados.
- **Stack:** Node 22.22.0, backend Express + Kysely sobre PostgreSQL 17 (Supabase), frontend React + Vite.
- **Base de datos:** las migraciones viven en `supabase/migrations` y se aplican a mano con `supabase db push`; no hay despliegue automático de migraciones. Los tipos de Kysely (`backend/src/db-types.ts`) se generan con `npm run db:types` y el CI verifica que estén al día.
- **Hosting:** Render (frontend y backend) en `dev` y `production`, con base de datos en dos proyectos de Supabase.

## Requisitos

- Node `22.22.0`, la versión de [.nvmrc](.nvmrc); el CI y Render usan la misma. `engines` acepta `>=22.13 <23` en el backend y `>=22.22 <23` en el frontend (lo exige React Router 8).
- Para las pruebas de integración y de migraciones: Docker y la Supabase CLI (el CI usa la `3.5.0`).

## Desarrollo local


1. Copia `backend\.env.example` a `backend\.env` y completa `DATABASE_URL` con la URL de tu base de datos de desarrollo. Configura `FRONTEND_ORIGIN` y genera `ACCESS_TOKEN_SECRET` localmente (por ejemplo, con `[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))` en PowerShell). No guardes ese secreto en el repositorio. Si la conexión remota requiere un certificado CA personalizado, configura `DATABASE_CA_CERT`.
2. En una terminal, instala las dependencias e inicia el backend:

   ```powershell
   Set-Location backend
   npm install
   npm run db:types
   npm run dev
   ```

3. En otra terminal, instala las dependencias e inicia el frontend:

   ```powershell
   Set-Location frontend
   npm install
   npm run dev
   ```

El servidor de desarrollo de Vite reenvía las solicitudes `/api` al backend local.

## Pruebas

| Dónde | Comando | Qué hace |
| --- | --- | --- |
| `backend` | `npm test` | Pruebas unitarias y de la app Express, sin base de datos. |
| `backend` | `npm run build` / `npm run typecheck:integration` | Typecheck del backend y de las pruebas de integración. |
| `backend` | `npm run test:integration` | Repositorios contra PostgreSQL real con el rol `zentra_app`. |
| `backend` | `npm run test:integration:local` | Lo mismo, pero arranca Docker Desktop y el stack si hace falta y al terminar apaga solo lo que arrancó (conserva los datos). Requiere PowerShell 7. |
| `backend` | `DB_TYPES_CHECK_URL=<url local> npm run db:types:check` | Falla si `db-types.ts` no coincide con las migraciones. |
| `frontend` | `npm run lint` / `npm test` / `npm run build` | Lint, pruebas con Vitest (la de `version-plugin`) y typecheck + build. |
| raíz | `supabase test db supabase/tests/database` | Pruebas SQL de las migraciones (con el stack local en marcha). |

Las pruebas de integración y de migraciones necesitan el stack local de Supabase. Es el mismo que arranca el CI:

```powershell
supabase start --exclude gotrue,realtime,storage-api,imgproxy,kong,mailpit,postgrest,postgres-meta,studio,edge-runtime,logflare,vector,supavisor
```

El stack usa `postgresql://postgres:postgres@127.0.0.1:54322/postgres`; el seed (`supabase/seed.sql`) se aplica solo. Las pruebas de integración **se niegan a ejecutarse** si `DATABASE_URL` o `INTEGRATION_ADMIN_DATABASE_URL` no apuntan a `localhost`, `127.0.0.1` o `::1`, porque crean y borran datos. Detén el stack con `supabase stop --no-backup`.

## CI y despliegue

Tres workflows separan la integración (CI) del despliegue (CD):

- `.github/workflows/ci.yml` corre en PRs hacia `dev` y `main`, y también como workflow reutilizable (`workflow_call`) llamado por `cd.yml`. Solo ejecuta los jobs de las áreas que cambiaron (`frontend/`, `backend/`, `supabase/`, `.nvmrc` o el propio `ci.yml`).
- `.github/workflows/cd.yml` corre en pushes a `dev` y `main`. Su job `ci` llama a `ci.yml` y, si termina en `success`, el job `deploy-dev` (en `dev`) o `deploy-prod` (en `main`) llama a `deploy.yml`. `ci.yml` ya no se dispara por `push`: así el CI no corre dos veces.
- `.github/workflows/deploy.yml` es el workflow reutilizable de despliegue, común a `dev` y producción. Tiene dos jobs, `deploy` (dispara los Deploy Hooks de Render) y `verify` (comprueba el resultado). En los checks aparecen como `deploy-dev / deploy`, `deploy-dev / verify`, `deploy-prod / deploy` y `deploy-prod / verify`.

Jobs de `ci.yml`:

- `frontend`: lint, `npm test --if-present` y build (incluye typecheck).
- `backend`: `npm test` y `npm run build`.
- `database`: arranca una sola vez el stack local de Supabase y ejecuta, en orden, las pruebas SQL de las migraciones, el typecheck de integración, `db:types:check` y las pruebas de integración del backend. Corre si cambia `backend/` o `supabase/`.
- `migrations-check`: compara las migraciones del repo con las de la base remota (ver "Verificación de migraciones"): prod en PRs hacia `main` y pushes a `main`, dev en pushes a `dev`.
- `ci-ok`: agrega todos los anteriores (los omitidos cuentan como correctos). Es el check que conviene exigir en la protección de ramas; esa regla se configura a mano en GitHub. En los PRs se llama `ci-ok`; en los pushes aparece dentro de `cd.yml` como `ci / ci-ok` (comprobado en una corrida real), y no es el check requerido.

Los jobs `changes` y `ci-ok` tienen `timeout-minutes` de 5 y 2 (en la práctica tardan menos de 15 s y 3 s).

Notas del llamado desde `cd.yml`:

- Los secretos `MIGRATIONS_DB_URL_PROD` y `MIGRATIONS_DB_URL_DEV` son secretos de los Environments `migrations-readonly-prod` y `migrations-readonly-dev`. `cd.yml` los pasa por nombre (no usa `secrets: inherit`); si el llamador no los pasara, el job los recibiría vacíos y `check-migrations.sh` fallaría con el código 5.
- `ci.yml` pide `pull-requests: read` (lo usa `paths-filter` en PRs), así que el job `ci` de `cd.yml` debe concederlo: un workflow llamado no puede pedir más permisos que el llamador.
- `cd.yml` no define `concurrency` de workflow: un workflow llamado ve el nombre del llamador en `github.workflow`, y repetir el mismo grupo cancelaría al llamador.

### Workflow `deploy.yml`

Recibe estas entradas desde `cd.yml`:

| Entrada | `dev` | `prod` |
|---|---|---|
| `name` | `dev` | `prod` |
| `environment` | vacío | `production` |
| `expected-app-env` | `dev` | `production` |
| `frontend-url` | `vars.FRONTEND_URL_DEV` | `vars.FRONTEND_URL_PROD` |
| secretos `HOOK_BACKEND` / `HOOK_FRONTEND` | `RENDER_HOOK_*_DEV` | `RENDER_HOOK_*_PROD` |

Los secretos se pasan por nombre (no `inherit`). El Environment se declara en el job `deploy` del workflow llamado, porque el job que llama no puede usar la clave `environment`. El grupo de `concurrency` es `deploy-<name>` (`deploy-dev` y `deploy-prod`) y no cancela deploys en curso.

### Despliegue en `dev` (automático)

Un push a `dev` sigue el flujo `ci → deploy-dev` (`deploy` y `verify`), dentro de `cd.yml`. `deploy-dev` no corre en `main` ni en PRs (los PRs ni siquiera ejecutan `cd.yml`).

- `deploy`: solo corre si el job `ci` terminó en `success`. Llama con `POST` a los Deploy Hooks de Render del backend y del frontend de dev, añadiendo `&ref=<SHA del push>` para desplegar ese commit. Falla con un mensaje claro si falta un secreto o si Render responde 404 (el commit no existe), 401 (hook incorrecto o regenerado) u otro código. Un 200 solo significa que Render aceptó la orden. No reintenta, para no encolar deploys duplicados, y nunca imprime las URLs de los hooks.
- `verify`: espera, hasta 15 minutos compartidos y consultando cada 15 s, a que `/api/health` (backend) y `/version.json` (frontend, generado en el build con `RENDER_GIT_COMMIT`) devuelvan el SHA del push, o un commit posterior que lo contenga (se comprueba con la API `compare` de GitHub; en ese caso pasa con un aviso). Exige `app_env=dev` y que la raíz responda 200 con `id="root"`. Todo se consulta por la URL del frontend, que reenvía `/api` al backend.

Requisitos (se configuran a mano):

- Secretos de GitHub: `RENDER_HOOK_BACKEND_DEV` (Web Service) y `RENDER_HOOK_FRONTEND_DEV` (Static Site), con la URL completa del Deploy Hook de Render (incluye `?key=...`).
- Variable de GitHub (no secreto): `FRONTEND_URL_DEV`, sin barra final.
- En Render, los dos servicios de dev con auto-deploy en **Off**. Con "After CI Checks Pass" Render espera todos los checks del commit, y `verify` espera al deploy: se bloquearían mutuamente.

La primera ejecución exitosa de `deploy` y `verify` fue el 2026-12-11, al mergear el PR #10 en `dev`.

En los pushes a `dev`, el filtro de rutas compara contra el commit anterior de la rama: un cambio solo de documentación omite `frontend`, `backend` y `database`, pero `deploy` y `verify` siguen corriendo. Esto se validó el 2026-12-11 tras corregir las condiciones de `deploy` y `verify` con `!cancelled()`.

Limitación conocida de `verify`: si alguien despliega a mano en el servicio de dev un commit de otra rama que descienda del SHA del run, `verify` lo daría por bueno. Es un caso raro y aceptado en `dev`.

### Producción

Un push a `main` sigue el flujo `ci → deploy-prod` (`deploy` y `verify`), dentro de `cd.yml`. `deploy-prod` no corre en `dev` ni en PRs, y no forma parte de `ci-ok`. Usa el mismo `deploy.yml` que `dev` con estas diferencias: `RENDER_HOOK_BACKEND_PROD` y `RENDER_HOOK_FRONTEND_PROD`, la variable `FRONTEND_URL_PROD`, `app_env=production` y el Environment `production`.

- **Sin aprobación manual.** La puerta de producción es el PR a `main`: 1 aprobación, `ci-ok` y la verificación de migraciones (`migrations-check`). Después, el deploy es automático.
- Solo el job `deploy` de `deploy.yml` usa `environment: production` (solo cuando la entrada `environment` no está vacía). Ese Environment está restringido a la rama `main` y no tiene reviewers ni wait timer; sirve para que solo `main` pueda leer los secretos de los hooks. `verify` no lo usa porque no necesita secretos.
- Secretos de GitHub (en el Environment `production`): `RENDER_HOOK_BACKEND_PROD` y `RENDER_HOOK_FRONTEND_PROD`. Variable de repositorio: `FRONTEND_URL_PROD`, sin barra final.
- En Render, los dos servicios de producción con auto-deploy en **Off**. Si se activa, cada merge desplegaría dos veces y `verify` podría bloquearse esperando checks.
- Fuera de alcance: rollback automático o manual. Para volver atrás hay que redesplegar un commit anterior desde Render.

### Verificación de migraciones

`scripts/check-migrations.sh` compara las versiones de `supabase/migrations/` con las de `supabase_migrations.schema_migrations` de una base remota y falla si difieren. En el CI lo ejecuta el job `migrations-check` contra **prod** (PRs a `main` y pushes a `main`) y contra **dev** (pushes a `dev`), y también se puede ejecutar a mano.

El job corre en PRs hacia `main` y en pushes a `main` (contra prod) y en pushes a `dev` (contra dev), y forma parte de `ci-ok`. **No corre en PRs hacia `dev`**: obligaría a aplicar cada migración antes de mergear y fallaría cuando dos PRs llevan migraciones a la vez. En `dev` actúa como puerta antes del despliegue: `deploy-dev` depende de `ci`, así que no se despliega código cuya migración falta en dev. Falla si la base no tiene una migración del repo, si tiene una versión que el repo no tiene, o si no puede leer el historial (conexión, salida inesperada, lista vacía o falta el secreto). Requisitos, a mano en GitHub (uno por base):

- Environments `migrations-readonly-prod` y `migrations-readonly-dev`, sin reglas de aprobación y distintos de los que se usen para desplegar.
- Secreto de cada Environment (`MIGRATIONS_DB_URL_PROD` y `MIGRATIONS_DB_URL_DEV`): URL del pooler con el rol de solo lectura, `postgresql://zentra_migrations_ro.<ref>:<contraseña>@<host-del-pooler>:5432/postgres`. Cada ejecución solo lee el secreto de su propio Environment; la de dev nunca usa la URL de prod. La contraseña del rol `zentra_migrations_ro` se fija a mano en cada base (ver `supabase/permissions.md`).

Consecuencia: al añadir una migración, hay que aplicarla en dev antes de mergear a `dev` y en prod antes de mergear a `main`; si no, el check falla. Si falla en un push a `dev`: aplica la migración (`supabase db push --remote=<ref-dev>`) y relanza solo los jobs fallidos del run; no hace falta un commit nuevo. Los PR de Dependabot no reciben secretos, así que ese job fallaría en ellos.

Ejecución a mano (usa el rol de solo lectura `zentra_migrations_ro`, ver [`supabase/permissions.md`](supabase/permissions.md), y la URL del pooler de Supabase, que es IPv4: la conexión directa solo tiene IPv6). La URL llega por la variable `MIGRATIONS_DB_URL`, nunca como argumento, y el script no la imprime:

```powershell
$sec = Read-Host "URL (pooler)" -AsSecureString
$env:MIGRATIONS_DB_URL = [System.Net.NetworkCredential]::new('', $sec).Password
bash scripts/check-migrations.sh
Remove-Item Env:MIGRATIONS_DB_URL
```

Códigos de salida: `0` sincronizado; `1` hay migraciones del repo que la base remota no tiene; `2` la base remota tiene versiones que el repo no; `3` ambos; `4` no se pudo leer el historial remoto (conexión, salida inesperada o lista vacía); `5` entrada inválida (nombre de migración mal formado, versión repetida o falta la URL).

Las pruebas del script se ejecutan con `bash scripts/check-migrations.test.sh` (no necesitan base de datos; los casos con la CLI real se omiten si el stack local no está corriendo). El parseo depende del formato JSON de la CLI 3.5.0: si se actualiza la CLI, hay que repetir las pruebas.

### Configuración de los servicios en Render

- `NODE_VERSION=22.22.0`.
- `APP_ENV=dev` en dev y `APP_ENV=production` en producción.
- Backend: build `npm ci --include=dev && npm run build`, start `npm start`, más las variables de [`backend/.env.example`](backend/.env.example).

## Autenticación del backend

Configura `FRONTEND_ORIGIN` con el origen exacto del frontend y `ACCESS_TOKEN_SECRET`
con un secreto aleatorio de al menos 32 bytes, gestionado fuera del repositorio.
El envío de correo usa únicamente `RESEND_API_KEY` y `EMAIL_FROM`, configurados
en el backend de cada despliegue. En desarrollo/MVP puede usarse
`EMAIL_FROM=onboarding@resend.dev`; cada desarrollador configura su propia clave
de Resend en `backend/.env`. No compartas ni confirmes claves en el repositorio.
Con `onboarding@resend.dev`, Resend limita la entrega al correo verificado de
la cuenta propietaria de la API key; usa esa dirección para las pruebas locales
y la demostración MVP.
`APP_ENV` solo acepta `local`, `dev` o `production` (si no se define, se usa
`local`; cualquier otro valor impide el arranque). El atributo `Secure` de la
cookie se activa en todo ambiente distinto de `local`.
El refresh token se entrega solo en una cookie `HttpOnly`, `SameSite=Strict`,
limitada a `/api/auth`; el backend guarda únicamente su hash SHA-256.

Endpoints disponibles:

| Método | Ruta | Uso |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Recibe `{ "email", "password", "portal"? }` (`empleado` por defecto o `backoffice`); devuelve un access token y establece la cookie de refresh. |
| `POST` | `/api/auth/refresh` | Lee la cookie de refresh, la rota y devuelve un nuevo access token. Reutilizar un token rotado revoca la sesión. |
| `POST` | `/api/auth/logout` | Revoca la sesión asociada a la cookie y la limpia; responde `204`. |
| `GET` | `/api/auth/sessions` | Requiere Bearer; devuelve `{ "sessions": [...] }` con las sesiones activas propias. |
| `DELETE` | `/api/auth/sessions/:sessionId` | Requiere Bearer; revoca una sesión propia y responde `204`. |
| `POST` | `/api/auth/invitations/:employeeId` | Requiere sesión de backoffice de RR. HH.; invita a un empleado activo existente sin cuenta. Responde `202`. |
| `POST` | `/api/auth/activation/confirm` | Recibe `{ "token", "password" }`; activa la cuenta y responde `204`. |
| `POST` | `/api/auth/password/forgot` | Recibe `{ "email" }`; envía un código de 6 dígitos y responde `202` sin revelar si existe la cuenta. |
| `POST` | `/api/auth/password/verify-code` | Recibe `{ "email", "code" }`; si el código es válido responde `{ "token" }` para `password/reset`. |
| `POST` | `/api/auth/password/reset` | Recibe `{ "token", "password" }`; cambia la contraseña, revoca las sesiones activas, envía un correo de aviso y responde `204`. |
| `POST` | `/api/auth/password/change` | Requiere Bearer; recibe `{ "currentPassword", "newPassword" }`, revoca las demás sesiones y los enlaces de restablecimiento pendientes, envía un correo de aviso y responde `204`. |

#### Contratos y validación de credenciales

- El correo de login se recorta, valida como email y se normaliza a minúsculas.
  La contraseña de login no puede estar vacía y debe caber en el límite de
  72 bytes UTF-8 de bcrypt.
- Toda contraseña nueva (activar, restablecer o cambiar) requiere al menos
  12 caracteres, una mayúscula y un número, y no más de 72 bytes UTF-8. Se
  rechazan las obvias: secuencias, repeticiones y palabras comunes, también
  acompañadas de un año. La contraseña se almacena con bcrypt (12 rondas); no
  se devuelve su hash. El login no aplica estas reglas, así que las cuentas
  existentes siguen entrando.
- El login solo crea una sesión para una cuenta activada y asociada a un
  empleado activo. Una cuenta inexistente, no activada, asociada a un empleado
  inactivo, bloqueada o con contraseña incorrecta recibe la misma respuesta
  `401 invalid_credentials`.
- Con `portal: "backoffice"` solo entra el rol `rrhh`; cualquier otro recibe
  ese mismo `401`, sin sesión y sin sumar intentos a la cuenta.
- Cinco intentos fallidos de una misma IP contra un mismo correo devuelven `429`
  durante 15 minutos, sin afectar a ese correo desde otras IPs.
- Veinte contraseñas incorrectas (desde cualquier IP) para una cuenta existente
  de un empleado activo activan un bloqueo de 15 minutos. Durante el bloqueo, nuevos intentos
  no aumentan el contador. Un login exitoso limpia el contador y el bloqueo;
  tras vencer un bloqueo, un nuevo intento fallido comienza el contador otra
  vez.
- Las cuentas de demostración del seed tienen hashes deliberadamente inválidos
  y no permiten iniciar sesión.

#### Access token, refresh token y sesiones

- El login y el refresh devuelven JSON con `accessToken`, `expiresIn` (900
  segundos), `tokenType: "Bearer"` y `user` (`employeeId`, `role` y `portal`).
- Cada sesión guarda el portal en el que se abrió (`sesion.portal`) y no cambia.
  Las rutas de RR. HH. exigen rol `rrhh` **y** sesión de `backoffice`; si no,
  responden `403`.
- El access token es un JWT HS256 con duración de 15 minutos, emisor
  `zentra-api`, audiencia `zentra-pwa`, `sub` igual al ID del empleado y `sid`
  igual al ID de sesión. Se valida también contra la sesión en PostgreSQL en
  cada petición autenticada; tener un JWT vigente no basta si la sesión fue
  revocada, expiró o ya no corresponde al empleado.
- El refresh token contiene 32 bytes aleatorios codificados como Base64 URL
  (43 caracteres). Solo se entrega en la cookie `zentra_refresh`, con
  `HttpOnly`, `SameSite=Strict`, `Path=/api/auth` y `Secure` fuera del ambiente
  `local`. En PostgreSQL solo se guarda su hash SHA-256. Cada refresh invalida
  el token anterior y establece el siguiente en la cookie.
- Si se presenta un refresh token ya rotado, se revoca su sesión y se responde
  `401 session_unavailable`. Los refresh tokens inválidos, expirados o de
  sesiones inactivas también se rechazan y la cookie se limpia.
- La sesión tiene una duración absoluta de 7 días que no se extiende al
  refrescar. Además, cada petición autenticada valida y actualiza la última
  actividad: el límite es de 30 minutos para RR. HH. y 8 horas para empleados
  y supervisores. Se aplica el rol vigente en la base de datos.
- Las rutas `/login`, `/refresh` y `/logout` exigen que el encabezado `Origin`
  coincida exactamente con `FRONTEND_ORIGIN`. Las rutas de sesiones requieren
  `Authorization: Bearer <access-token>` y solo permiten listar o revocar
  sesiones del empleado autenticado.
- Cerrar sesión revoca la sesión asociada al refresh token. Un cambio de
  contraseña también revoca todas las sesiones activas de la cuenta.

#### Invitación, activación y restablecimiento

- Los tokens de activación y restablecimiento se generan con 32 bytes
  aleatorios y en la base de datos solo se guarda su hash SHA-256. Son de un
  solo uso y su formato es Base64 URL de 43 caracteres. El de activación viaja
  en el enlace del correo.
- Para restablecer la contraseña el correo lleva un **código de 6 dígitos**, del
  que se guarda un HMAC-SHA256 con clave derivada de `ACCESS_TOKEN_SECRET`.
  `password/verify-code` lo canjea por el token de 43 caracteres. Cinco intentos
  fallidos (`token_cuenta.intentos_fallidos`) anulan el código, y una cuenta
  recibe como máximo cinco por hora; pasado el tope no se envía nada.
- La vigencia se lee de `organizacion.vigencia_token_activacion_horas` o
  `organizacion.vigencia_token_restablecimiento_minutos`. Emitir un token nuevo
  invalida el anterior que siga sin usarse para el mismo empleado y propósito.
- La invitación solo se emite para empleados activos que aún no tienen cuenta.
  La fila de `usuario` se crea al consumir correctamente el enlace de
  activación; el rol inicial es `empleado`.
- La solicitud pública de restablecimiento responde igual exista o no la
  cuenta. El token solo se emite para una cuenta activada de un empleado
  activo. La nueva contraseña debe ser distinta de la actual.
- El enlace de activación apunta a `/activate-account` en el frontend.
  `/reset-password` recibe el token que devuelve `password/verify-code`; los
  scripts `create-rrhh` y `dev-link` imprimen ese enlace directamente.

#### Límite de intentos por IP y cabeceras de seguridad

- `express-rate-limit` protege las rutas públicas de autenticación. Al superar el
  límite responde `429` con `{error:{code:"too_many_requests"}}` y la cabecera
  `Retry-After`. Valores por defecto (en `middleware/rate-limit.ts`):

  | Ruta | Límite por IP | Cuenta |
  |---|---|---|
  | `POST /auth/login` | 10 / 15 min, y 5 / 15 min por IP + correo | solo intentos fallidos |
  | `POST /auth/password/forgot` | 10 / hora | todas (cada una envía un correo) |
  | `POST /auth/password/verify-code`, `/auth/password/reset` y `/auth/activation/confirm` | 10 / 15 min, compartido | solo intentos fallidos |
  | `POST /auth/password/change` | 5 / 15 min, por usuario (no por IP) | solo intentos fallidos |

  Los intentos exitosos no cuentan para que una oficina con una sola IP pública
  no se bloquee a sí misma. Las peticiones rechazadas por la comprobación de
  `Origin` tampoco consumen el límite.
- Los contadores viven en memoria del proceso: con **una sola instancia** del
  backend son exactos; con varias, cada instancia cuenta por separado y haría
  falta un almacén compartido.
- `TRUST_PROXY` define en qué proxies confía el backend al leer `X-Forwarded-For`:
  `render` (por defecto) confía en loopback, en las redes privadas de Render y en los
  rangos de Cloudflare (`config/cloudflare-ips.ts`, copiados de
  https://www.cloudflare.com/ips-v4 y `ips-v6`; revisarlos de vez en cuando); `none` usa la IP
  del socket. La IP del cliente es la primera, de derecha a izquierda, fuera de esos rangos, así
  que lo que el cliente añada a la izquierda se ignora. No se usa un número de saltos porque en
  Render varía: por el frontend (rewrite `/api/*`) hay 5 saltos y directo al backend 3.
  Es seguro aunque no haya proxy: una IP pública fuera de la lista nunca es de confianza.
- `helmet` añade las cabeceras de seguridad por defecto (HSTS, `nosniff`,
  `X-Frame-Options`, `Cross-Origin-Resource-Policy`, etc.).

## Alta masiva de empleados desde Excel

Solo backend (la pantalla del portal es otro issue). Todos los endpoints exigen
sesión y rol `rrhh`; la autorización se comprueba **antes** de recibir el archivo.

| Método y ruta | Qué hace |
| --- | --- |
| `GET /api/employees/import/template` | Descarga la plantilla `.xlsx` (hoja `Empleados` + hoja `Instrucciones`). |
| `POST /api/employees/import/validate` | Valida el archivo sin escribir nada. `200` si está listo; `422` con el reporte si hay errores. |
| `POST /api/employees/import/confirm` | Vuelve a validar todo y, si está limpio, crea los empleados en **una transacción** (`201 {creados, avisos}`). Con errores, `422` y no escribe nada. |

Las dos rutas `POST` reciben `multipart/form-data` con **un** archivo en el campo
`file`. El portal debe reenviar el mismo archivo a `confirm`: el servidor no
guarda estado entre las dos llamadas. Errores de subida: `400 file_required` /
`invalid_upload` y `413 file_too_large`.

**Límites:** un `.xlsx` por vez, máximo 1 MB y 500 empleados. Se verifica la firma
del archivo y el tamaño descomprimido (protección contra zip bombs; ExcelJS no la
trae). Se rechazan las celdas con fórmulas y las fechas escritas como texto.

**Reglas de datos** (la fuente única es `backend/src/employees/import-columns.ts`;
la plantilla se genera desde ahí y lleva número de versión):

- Obligatorias: `nombres`, `apellidos`, `correo`, `documento_identidad`,
  `departamento`, `cargo`, `fecha_ingreso`. Opcionales: `jornada`, `remoto`,
  `ubicacion`, `telefono`, `direccion`, `fecha_nacimiento`, `dias_disfrutados`.
- Correo en minúsculas (también lo exige un `CHECK` en la base). Cédula de 11
  dígitos, con o sin guiones; se guarda sin guiones. Un dígito verificador
  dudoso **solo avisa**, no bloquea.
- `jornada` y `ubicacion` vacías: si hay una sola activa se asigna y se avisa;
  si hay varias es error de esa fila; si no hay ninguna es error del archivo.
  `remoto = Sí` exige dejar la ubicación vacía.
- `fecha_ingreso` no puede ser futura y el empleado debe tener 18 años o más;
  «hoy» se calcula con `organizacion.zona_horaria`.
- Con 12 meses o más de servicio se crea el `saldo_vacaciones` del año de servicio
  en curso (inicio = último aniversario) con los días de `escala_vacaciones`
  (referencial: 12 meses → 14 días, 60 → 18; falta confirmar el art. 177 del
  Código de Trabajo). Con menos de 12 meses no se crea saldo.
- Se crea `empleado` con `estado = 'activo'`. La fila de `usuario` la crea la
  activación, no la importación. Rol y supervisores quedan fuera de alcance.
- Auditoría: una fila por empleado (`accion = 'crear'`, `origen =
  'importacion_excel'`, `actor_id` = quien confirma), sin cédula, teléfono,
  dirección ni fecha de nacimiento porque `auditoria` no se puede editar ni borrar.

**Rendimiento:** validar usa 6 consultas de tamaño fijo en paralelo
(`cargo`+`departamento`, `jornada`, `ubicacion_trabajo`, `escala_vacaciones`,
`organizacion` y una de existentes con `= ANY`); confirmar agrega 3 `INSERT`
multifila. No crecen con el número de filas. Medido en local con 500 filas:
lectura y validación del archivo ≈ 0,1 s.

**Invitaciones:** no hay endpoint masivo. Tras `confirm`, el portal llama
`POST /api/auth/invitations/:employeeId` por cada id devuelto, de 3 a 5 a la vez.
Resend permite 10 solicitudes por segundo por equipo por defecto y responde `429`
si se supera; revisa también la cuota diaria o mensual de tu plan. Reinvitar es
seguro: un token nuevo invalida el anterior. Si el envío falla (`502`) o el
empleado ya no es invitable (`404`), el portal puede reintentar solo esos.

**Dependencias:** `exceljs` y `multer`. `npm audit` marca hallazgos transitivos de
`exceljs` (`unzipper`, `archiver`/`glob`, `uuid`) que están en rutas que no usamos
(lector y escritor en streaming, `uuid` v3/v5/v6); aquí solo se usan
`workbook.xlsx.load` y `writeBuffer`. Vuelve a revisar al actualizar `exceljs`.

#### Prueba manual sugerida

1. `GET /template` y abrir el archivo en Excel o LibreOffice.
2. Subir un archivo con errores variados a `validate` y revisar mensajes y filas.
3. Subir uno limpio a `validate` y luego a `confirm`; comprobar `empleado`,
   `saldo_vacaciones` y `auditoria`.
4. Repetir `confirm` con el mismo archivo: debe fallar por correo y cédula existentes.
5. Invitar a 2 o 3 de los ids devueltos, activar con el enlace y entrar.
