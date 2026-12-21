# Frontend de Zentra

React 19 + Vite + Tailwind 4, con React Router v8 (modo de datos: `createBrowserRouter`). Requiere Node `>=22.22 <23` (el `.nvmrc` del repo ya usa `22.22.0`).

## Comandos

Desde `frontend/`:

| Comando | Para qué |
|---|---|
| `npm run dev` | Servidor de desarrollo (puerto 5173). Reenvía `/api` al backend local (`http://localhost:3000`) |
| `npm test` | Pruebas con Vitest |
| `npm run lint` | ESLint |
| `npm run build` | `tsc -b` y build de producción en `dist/` |

## Rutas

La tabla de rutas vive en `src/routes.tsx`; `src/main.tsx` crea el router con `createBrowserRouter` y lo renderiza con `RouterProvider` (se importa de `react-router/dom`; el resto de `react-router`, nunca de `react-router-dom`).

| Ruta | Pantalla |
|---|---|
| `/` | Inicio (`App.tsx`, pantalla provisional) |
| `/login` | Inicio de sesión |
| `/activate-account` | Activar la cuenta con el token del correo de invitación |
| `/forgot-password` | Pedir el código para restablecer la contraseña |
| `/verify-code` | Escribir el código de 6 dígitos recibido por correo |
| `/reset-password` | Elegir una contraseña nueva con el token que entrega la verificación del código |
| `*` | Página «no encontrada» (`NotFoundPage.tsx`) |

`/activate-account` y `/reset-password` leen el token de `?token=` y lo quitan de la URL sin dejarlo en el historial. Para añadir una ruta, agrégala a `routes.tsx` y cubre su caso en `routes.test.ts`. Las rutas protegidas por rol (RR. HH., supervisor, empleado) llegarán con el manejo de la sesión.

## Despliegue

El Static Site de Render necesita estas reglas de *Redirects/Rewrites*, en este orden:

| Source | Destination | Action |
|---|---|---|
| `/api/*` | `https://<backend>.onrender.com/api/*` | Rewrite |
| `/*` | `/index.html` | Rewrite |

La segunda hace que recargar una ruta como `/forgot-password` sirva la aplicación en lugar de un 404. El detalle del CI y los despliegues está en el [README de la raíz](../README.md).

## Estructura

- `src/routes.tsx`, `src/main.tsx`: rutas y arranque.
- `src/modules/auth/`: pantallas de cuenta, una carpeta por pantalla (`login/`, `forgot-password/`, `verify-code/`, `set-password/`) con sus llamadas a la API y pruebas; lo que comparten va en `components/`.
- `src/modules/empleado/` y `src/modules/rrhh/`: lo que solo ve ese rol. Hoy, el diseño de las pantallas de cuenta de su portal (`EmployeeLayout`, `BackofficeLayout`) y su inicio provisional. `supervisor/` se crea con la primera pantalla de Mi equipo. Las pantallas de cuenta son las mismas en los dos portales y siguen en `auth/`.
- `src/app/components/`: componentes reutilizables entre módulos (marca, botones, formularios).
- `src/api/`: manejo común de errores de la API.
- `src/themes/`: tema de Tailwind.
