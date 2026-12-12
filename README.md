# Zentra

## Estado del proyecto

- **Implementado:** autenticación, sesiones, invitación de empleados y restablecimiento de cuenta (ver [Autenticación del backend](#autenticación-del-backend)).
- **Frontend:** esqueleto mínimo (React + Vite + Tailwind) con una prueba de Vitest; aún sin pantallas de negocio.
- **Stack:** Node 22.22.0, backend Express + Kysely sobre PostgreSQL 17 (Supabase), frontend React + Vite.
- **Base de datos:** las migraciones viven en `supabase/migrations` y se aplican a mano con `supabase db push`; no hay despliegue automático de migraciones. Los tipos de Kysely (`backend/src/db-types.ts`) se generan con `npm run db:types` y el CI verifica que estén al día.
- **Hosting:** Render (frontend y backend) en `dev` y `production`, con base de datos en dos proyectos de Supabase.

## Requisitos

- Node `22.22.0`, la versión de [.nvmrc](.nvmrc); el CI y Render usan la misma. `engines` acepta `>=22.13 <23`.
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
- `migrations-prod`: compara las migraciones del repo con las de prod (ver "Verificación de migraciones"). Solo en PRs hacia `main` y pushes a `main`.
- `ci-ok`: agrega todos los anteriores (los omitidos cuentan como correctos). Es el check que conviene exigir en la protección de ramas; esa regla se configura a mano en GitHub. En los PRs se llama `ci-ok`; en los pushes aparece dentro de `cd.yml` como `ci / ci-ok` (comprobado en una corrida real), y no es el check requerido.

Los jobs `changes` y `ci-ok` tienen `timeout-minutes` de 5 y 2 (en la práctica tardan menos de 15 s y 3 s).

Notas del llamado desde `cd.yml`:

- El secreto `MIGRATIONS_DB_URL_PROD` es un secreto del Environment `migrations-readonly-prod`. `cd.yml` lo pasa por nombre (no usa `secrets: inherit`); si el llamador no lo pasara, el job lo recibiría vacío y `check-migrations.sh` fallaría con el código 5.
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

- **Sin aprobación manual.** La puerta de producción es el PR a `main`: 1 aprobación, `ci-ok` y la verificación de migraciones (`migrations-prod`). Después, el deploy es automático.
- Solo el job `deploy` de `deploy.yml` usa `environment: production` (solo cuando la entrada `environment` no está vacía). Ese Environment está restringido a la rama `main` y no tiene reviewers ni wait timer; sirve para que solo `main` pueda leer los secretos de los hooks. `verify` no lo usa porque no necesita secretos.
- Secretos de GitHub (en el Environment `production`): `RENDER_HOOK_BACKEND_PROD` y `RENDER_HOOK_FRONTEND_PROD`. Variable de repositorio: `FRONTEND_URL_PROD`, sin barra final.
- En Render, los dos servicios de producción con auto-deploy en **Off**. Si se activa, cada merge desplegaría dos veces y `verify` podría bloquearse esperando checks.
- Fuera de alcance: rollback automático o manual. Para volver atrás hay que redesplegar un commit anterior desde Render.

### Verificación de migraciones

`scripts/check-migrations.sh` compara las versiones de `supabase/migrations/` con las de `supabase_migrations.schema_migrations` de una base remota y falla si difieren. En el CI lo ejecuta el job `migrations-prod` contra **prod**, y también se puede ejecutar a mano.

El job corre solo en PRs hacia `main` y en pushes a `main` (en `dev` se omite) y forma parte de `ci-ok`. Falla si prod no tiene una migración del repo, si prod tiene una versión que el repo no tiene, o si no puede leer el historial (conexión, salida inesperada, lista vacía o falta el secreto). Requisitos, a mano en GitHub:

- Environment `migrations-readonly-prod`, sin reglas de aprobación y distinto del que se use para desplegar a prod.
- Secreto de ese Environment `MIGRATIONS_DB_URL_PROD`: URL del pooler con el rol de solo lectura, `postgresql://zentra_migrations_ro.<ref-prod>:<contraseña>@aws-1-us-east-2.pooler.supabase.com:5432/postgres`.

Consecuencia: al añadir una migración, hay que aplicarla en prod antes de mergear el PR a `main`; si no, el check falla. Los PR de Dependabot no reciben secretos, así que ese job fallaría en ellos.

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
| `POST` | `/api/auth/login` | Inicia una sesión con `email` y `password`; devuelve un access JWT de 15 minutos. |
| `POST` | `/api/auth/refresh` | Rota el refresh token y emite un nuevo access JWT; reutilizar uno ya rotado revoca la sesión y responde `401`. |
| `POST` | `/api/auth/logout` | Revoca la sesión asociada a la cookie y la limpia. |
| `GET` | `/api/auth/sessions` | Lista las sesiones activas del empleado autenticado. |
| `DELETE` | `/api/auth/sessions/:sessionId` | Revoca una sesión propia. |
| `POST` | `/api/auth/invitations/:employeeId` | RR. HH. invita a un empleado existente que aún no tiene cuenta. |
| `POST` | `/api/auth/activation/confirm` | Crea la cuenta del empleado al confirmar el token y establecer contraseña. |
| `POST` | `/api/auth/password/forgot` | Solicita un enlace de restablecimiento; la respuesta no revela si el correo existe. |
| `POST` | `/api/auth/password/reset` | Consume el token y cambia la contraseña; revoca las sesiones activas. |

Las rutas de autenticación que usan cookies requieren el encabezado `Origin`
igual a `FRONTEND_ORIGIN`. Las rutas de sesiones requieren
`Authorization: Bearer <access-token>`. Cada petición autenticada valida la
sesión en la base de datos, usa el rol actual para el límite de inactividad,
y actualiza su actividad. RR. HH. tiene 30 minutos de inactividad; empleados y
supervisores, 8 horas. La duración absoluta es de 7 días.

El login devuelve el mismo error para credenciales inválidas y cuentas
bloqueadas; cinco intentos fallidos bloquean la cuenta durante 15 minutos.
El límite de intentos por IP está aplazado: no se configura un almacén
compartido de rate limiting y no se usa un contador en memoria. Las solicitudes
públicas de restablecimiento tampoco tienen limitación por IP todavía; antes de
exponerlas a tráfico de producción se debe añadir protección compartida o de
borde.
Las cuentas de demostración del seed tienen hashes deliberadamente inválidos
y no permiten iniciar sesión.
Los tokens de activación y restablecimiento se guardan como hashes, vencen
según `organizacion.vigencia_token_activacion_horas` y
`organizacion.vigencia_token_restablecimiento_minutos`, y son de un solo uso.
La invitación crea la fila de `usuario` solo después de que el empleado
confirma su enlace; las cuentas activadas por invitación reciben inicialmente
el rol `empleado`. La activación enlaza con `/activate-account` y el
restablecimiento con `/reset-password` en el frontend.
