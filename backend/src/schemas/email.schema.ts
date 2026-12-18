import { z } from 'zod'

// Misma regla que ck_empleado_correo_normalizado: minúsculas y sin espacios en los extremos.
export const emailSchema = z.string().trim().toLowerCase().email().max(254)
