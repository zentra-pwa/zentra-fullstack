import { useSyncExternalStore } from 'react'

const POINTER = '(hover: hover) and (pointer: fine)'
const INSTALLED = '(display-mode: standalone)'

/**
 * El backoffice es solo para computadora: puntero preciso con hover y fuera de una app instalada.
 * Es una regla de interfaz, no de seguridad; las credenciales y los roles los exige el backend.
 */
export function isDesktopBrowser(): boolean {
  const matches = (query: string) => globalThis.matchMedia?.(query).matches ?? false
  const iosInstalled = (globalThis.navigator as { standalone?: boolean } | undefined)?.standalone === true
  return matches(POINTER) && !matches(INSTALLED) && !iosInstalled
}

function subscribe(onChange: () => void): () => void {
  const lists = [POINTER, INSTALLED].map((query) => globalThis.matchMedia(query))
  lists.forEach((list) => list.addEventListener('change', onChange))
  return () => lists.forEach((list) => list.removeEventListener('change', onChange))
}

/** Se actualiza si cambia el dispositivo, por ejemplo al conectar o quitar un ratón en una tablet. */
export const useDesktopBrowser = () => useSyncExternalStore(subscribe, isDesktopBrowser)
