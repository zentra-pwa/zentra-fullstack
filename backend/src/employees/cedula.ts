// Cédula dominicana: 11 dígitos (con o sin guiones). Se guarda sin guiones.

const CEDULA_FORMAT = /^(\d{3}-?\d{7}-?\d{1})$/

/** Devuelve los 11 dígitos, o undefined si el formato no es de cédula. */
export function normalizeCedula(value: string): string | undefined {
  const trimmed = value.trim()
  if (!CEDULA_FORMAT.test(trimmed)) return undefined
  return trimmed.replaceAll('-', '')
}

/** Algoritmo de Luhn sobre los 11 dígitos. Solo se usa para avisar: no bloquea la importación. */
export function isCedulaCheckDigitValid(digits: string): boolean {
  if (!/^\d{11}$/.test(digits)) return false
  let sum = 0
  for (let i = 0; i < 11; i++) {
    let digit = Number(digits[10 - i])
    if (i % 2 === 1) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
  }
  return sum % 10 === 0
}
