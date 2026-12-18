const MAX_HOPS = 5

/**
 * Número de proxies de confianza delante del backend (variable TRUST_PROXY_HOPS).
 * 0 = ninguno: se usa la IP del socket. Un valor mayor al real permitiría falsificar la IP con X-Forwarded-For.
 */
export function resolveTrustProxyHops(value: string | undefined): number {
  if (value === undefined || value === '') return 0

  if (!/^\d$/.test(value) || Number(value) > MAX_HOPS) {
    throw new Error(
      `TRUST_PROXY_HOPS must be an integer between 0 and ${MAX_HOPS} (received ${JSON.stringify(value)}).`,
    )
  }

  return Number(value)
}
