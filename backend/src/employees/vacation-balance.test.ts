import assert from 'node:assert/strict'
import test from 'node:test'
import { computeBalance, serviceMonths, type EscalaEntry } from './vacation-balance'
import { todayInTimeZone } from './plain-date'

const escala: EscalaEntry[] = [
  { mesesDesde: 12, dias: 14 },
  { mesesDesde: 60, dias: 18 },
]

test('con 11 meses no hay saldo; con 12 meses exactos sí, con 14 días', () => {
  assert.deepEqual(computeBalance('2025-01-15', '2025-12-14', escala), { kind: 'sin_saldo', meses: 10 })
  assert.deepEqual(computeBalance('2025-01-15', '2025-12-15', escala), { kind: 'sin_saldo', meses: 11 })
  assert.deepEqual(computeBalance('2025-01-15', '2026-01-14', escala), { kind: 'sin_saldo', meses: 11 })
  assert.deepEqual(computeBalance('2025-01-15', '2026-01-15', escala), {
    kind: 'saldo', meses: 12, periodoInicio: '2026-01-15', diasCorrespondientes: 14,
  })
})

test('el periodo empieza en el último aniversario', () => {
  assert.deepEqual(computeBalance('2023-03-10', '2026-12-18', escala), {
    kind: 'saldo', meses: 45, periodoInicio: '2026-03-10', diasCorrespondientes: 14,
  })
})

test('59 meses dan 14 días y 60 meses dan 18', () => {
  const at59 = computeBalance('2021-12-18', '2026-11-18', escala)
  assert.equal(at59.kind === 'saldo' && at59.diasCorrespondientes, 14)
  const at60 = computeBalance('2021-12-18', '2026-12-18', escala)
  assert.deepEqual(at60, { kind: 'saldo', meses: 60, periodoInicio: '2026-12-18', diasCorrespondientes: 18 })
})

test('ingreso de hoy da 0 meses y sin saldo; ingreso futuro también', () => {
  assert.deepEqual(computeBalance('2026-12-18', '2026-12-18', escala), { kind: 'sin_saldo', meses: 0 })
  assert.equal(serviceMonths('2027-01-01', '2026-12-18'), 0)
})

test('un ingreso el 29 de febrero cumple el 28 de febrero en años no bisiestos', () => {
  assert.equal(serviceMonths('2024-02-29', '2025-02-27'), 11)
  assert.equal(serviceMonths('2024-02-29', '2025-02-28'), 12)
  assert.deepEqual(computeBalance('2024-02-29', '2026-03-01', escala), {
    kind: 'saldo', meses: 24, periodoInicio: '2026-02-28', diasCorrespondientes: 14,
  })
})

test('sin escala se informa para que el archivo falle completo', () => {
  assert.deepEqual(computeBalance('2020-01-01', '2026-12-18', []), { kind: 'sin_escala' })
})

test('"hoy" depende de la zona horaria de la organización', () => {
  const instant = new Date('2026-12-19T03:30:00Z') // 23:30 del 18 en Santo Domingo (UTC-4)
  assert.equal(todayInTimeZone(instant, 'America/Santo_Domingo'), '2026-12-18')
  assert.equal(todayInTimeZone(instant, 'UTC'), '2026-12-19')
})
