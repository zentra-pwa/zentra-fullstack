import { expect, test } from 'vitest'
import { versionPlugin } from './version-plugin.ts'

interface EmittedFile {
  fileName: string
  source: string
}

function emittedBy(commit: string | undefined): EmittedFile[] {
  const emitted: EmittedFile[] = []
  const hook = versionPlugin(commit).generateBundle as unknown as (
    this: { emitFile(file: EmittedFile): void },
  ) => void
  hook.call({ emitFile: (file) => emitted.push(file) })
  return emitted
}

test('version.json contains the commit being built', () => {
  const [file, ...rest] = emittedBy('abadeb8c0ffee')

  expect(rest).toEqual([])
  expect(file.fileName).toBe('version.json')
  expect(JSON.parse(file.source)).toEqual({ commit: 'abadeb8c0ffee' })
})

test('version.json reports null when the commit is unknown or empty', () => {
  for (const commit of [undefined, '']) {
    const [file] = emittedBy(commit)
    expect(JSON.parse(file.source)).toEqual({ commit: null })
  }
})
