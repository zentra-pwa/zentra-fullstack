# Zentra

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

## Autenticación del backend

Configura `FRONTEND_ORIGIN` con el origen exacto del frontend y `ACCESS_TOKEN_SECRET`
con un secreto aleatorio de al menos 32 bytes, gestionado fuera del repositorio.
En producción, `APP_ENV=production` activa el atributo `Secure` de la cookie.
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

Las rutas de autenticación que usan cookies requieren el encabezado `Origin`
igual a `FRONTEND_ORIGIN`. Las rutas de sesiones requieren
`Authorization: Bearer <access-token>`. Cada petición autenticada valida la
sesión en la base de datos, usa el rol actual para el límite de inactividad,
y actualiza su actividad. RR. HH. tiene 30 minutos de inactividad; empleados y
supervisores, 8 horas. La duración absoluta es de 7 días.

El login devuelve el mismo error para credenciales inválidas y cuentas
bloqueadas; cinco intentos fallidos bloquean la cuenta durante 15 minutos.
El límite de intentos por IP está aplazado: no se configura un almacén
compartido de rate limiting y no se usa un contador en memoria.
Las cuentas de demostración del seed tienen hashes deliberadamente inválidos
y no permiten iniciar sesión.
El esquema de tokens de cuenta ya existe, pero los flujos de activación y
restablecimiento no están expuestos todavía: falta definir el servicio de
entrega de correo antes de implementarlos.
