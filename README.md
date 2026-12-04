
# Zentra

## Desarrollo local

1. Copia `backend\.env.example` a `backend\.env` y completa `DATABASE_URL` con la URL de tu base de datos de desarrollo. Si la conexión remota requiere un certificado CA personalizado, configura `DATABASE_CA_CERT`.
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