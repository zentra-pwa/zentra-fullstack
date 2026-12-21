import assert from 'node:assert/strict'
import test from 'node:test'
import { buildZip } from './zip-fixtures'
import { assertZipIsSafe, MAX_UNCOMPRESSED_BYTES, ZipGuardError } from './zip-guard'

test('acepta un zip normal', () => {
  assert.doesNotThrow(() => assertZipIsSafe(buildZip([{ name: 'a.xml', data: Buffer.from('<x/>') }])))
})

test('rechaza un zip bomb: pocos bytes comprimidos que se expanden mucho', () => {
  const bomb = buildZip([{ name: 'bomb.xml', data: Buffer.alloc(MAX_UNCOMPRESSED_BYTES + 1) }])
  assert.ok(bomb.length < 100 * 1024, `la bomba debe pesar poco (${bomb.length} bytes)`)
  assert.throws(() => assertZipIsSafe(bomb), ZipGuardError)
})

test('rechaza demasiados elementos internos', () => {
  const entries = Array.from({ length: 101 }, (_, i) => ({ name: `f${i}`, data: Buffer.from('x') }))
  assert.throws(() => assertZipIsSafe(buildZip(entries)), ZipGuardError)
})

test('rechaza datos que no son un zip o están truncados', () => {
  assert.throws(() => assertZipIsSafe(Buffer.from('no es un zip')), ZipGuardError)
  const zip = buildZip([{ name: 'a', data: Buffer.from('hola') }])
  assert.throws(() => assertZipIsSafe(zip.subarray(0, zip.length - 10)), ZipGuardError)
})

test('rechaza un zip que declara un tamaño descomprimido menor que el real', () => {
  const liar = buildZip([{ name: 'xl/media/bomb.png', data: Buffer.alloc(MAX_UNCOMPRESSED_BYTES + 1), declaredSize: 100 }])
  assert.throws(() => assertZipIsSafe(liar), ZipGuardError)
})

test('rechaza un zip que declara un tamaño descomprimido mayor que el real', () => {
  const liar = buildZip([{ name: 'a.xml', data: Buffer.from('<x/>'), declaredSize: 5000 }])
  assert.throws(() => assertZipIsSafe(liar), ZipGuardError)
})
