import { afterEach, describe, expect, it, vi } from 'vitest'
import { isDesktopBrowser } from './device'

function device({ pointer, installed = false, iosInstalled = false }: { pointer: boolean; installed?: boolean; iosInstalled?: boolean }) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('display-mode') ? installed : pointer,
  }))
  vi.stubGlobal('navigator', { standalone: iosInstalled })
}

afterEach(() => vi.unstubAllGlobals())

describe('isDesktopBrowser', () => {
  it.each([
    ['computadora con ratón', { pointer: true }, true],
    ['celular o tablet táctil', { pointer: false }, false],
    ['app instalada en computadora', { pointer: true, installed: true }, false],
    ['app instalada en iPhone', { pointer: true, iosInstalled: true }, false],
  ])('%s', (_label, options, expected) => {
    device(options)
    expect(isDesktopBrowser()).toBe(expected)
  })

  it('sin matchMedia no se asume computadora', () => {
    vi.stubGlobal('matchMedia', undefined)
    expect(isDesktopBrowser()).toBe(false)
  })
})
