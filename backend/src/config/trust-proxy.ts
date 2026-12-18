import { CLOUDFLARE_RANGES } from './cloudflare-ips'

export type TrustProxySetting = false | string[]

export const TRUST_PROXY_MODES = ['render', 'none'] as const

/**
 * Qué proxies cree el backend al leer X-Forwarded-For (variable TRUST_PROXY):
 * - render (por defecto): loopback, redes privadas de Render y Cloudflare. La IP del cliente es la
 *   primera, de derecha a izquierda, que no sea de esos rangos; lo que el cliente añada a la izquierda se ignora.
 *   Es seguro aunque no haya proxy: una IP pública que no esté en la lista nunca es de confianza.
 * - none: no se confía en ningún proxy y se usa la IP del socket.
 * No se usa un número de saltos: en Render varía según la ruta (por el frontend o directo al backend).
 */
export function resolveTrustProxy(value: string | undefined): TrustProxySetting {
  if (value === undefined || value === 'render') return ['loopback', 'uniquelocal', ...CLOUDFLARE_RANGES]
  if (value === 'none') return false

  throw new Error(
    `TRUST_PROXY must be one of: ${TRUST_PROXY_MODES.join(', ')} (received ${JSON.stringify(value)}).`,
  )
}
