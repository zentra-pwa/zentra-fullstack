import assert from 'node:assert/strict'
import test from 'node:test'
import { isCedulaCheckDigitValid, normalizeCedula } from './cedula'

test('normalizeCedula acepta 11 dígitos con o sin guiones y guarda sin guiones', () => {
  assert.equal(normalizeCedula('402-3071253-7'), '40230712537')
  assert.equal(normalizeCedula('40230712537'), '40230712537')
  assert.equal(normalizeCedula('  00113918205 '), '00113918205')
})

test('normalizeCedula rechaza letras, largo incorrecto y guiones mal puestos', () => {
  for (const bad of ['4023071253', '402307125377', '4023071253A', '40-23071253-7', '', 'abc', '402 3071253 7']) {
    assert.equal(normalizeCedula(bad), undefined, bad)
  }
})

test('isCedulaCheckDigitValid reconoce cédulas válidas y detecta dígito verificador malo', () => {
  assert.equal(isCedulaCheckDigitValid('00113918205'), true)
  assert.equal(isCedulaCheckDigitValid('40230712537'), true)
  assert.equal(isCedulaCheckDigitValid('00113918204'), false)
  assert.equal(isCedulaCheckDigitValid('00000000001'), false)
})

test('isCedulaCheckDigitValid rechaza entradas que no son 11 dígitos', () => {
  assert.equal(isCedulaCheckDigitValid('1234'), false)
  assert.equal(isCedulaCheckDigitValid('4023071253A'), false)
})

test('isCedulaCheckDigitValid acepta cédulas generadas con el algoritmo', () => {
  for (let n = 0; n < 200; n++) {
    const base = String(1_000_000_000 + n * 7_919).padStart(10, '0')
    // dígito que hace que la suma sea múltiplo de 10 (se prueba con los 10 posibles)
    const valid = Array.from({ length: 10 }, (_, d) => `${base}${d}`).filter(isCedulaCheckDigitValid)
    assert.equal(valid.length, 1, base)
  }
})
