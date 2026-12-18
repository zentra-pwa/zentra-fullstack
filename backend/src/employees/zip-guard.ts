// ExcelJS no limita el tamaño descomprimido: un .xlsx pequeño podría expandirse hasta agotar la memoria.
// Se lee el directorio central del zip (sin descomprimir nada) y se rechaza antes de cargarlo.

export const MAX_ZIP_ENTRIES = 100
export const MAX_UNCOMPRESSED_BYTES = 20 * 1024 * 1024

const EOCD_SIGNATURE = 0x06054b50
const CENTRAL_SIGNATURE = 0x02014b50
const ZIP64_MARKER = 0xffffffff

export class ZipGuardError extends Error {}

export function assertZipIsSafe(buffer: Buffer): void {
  if (buffer.length < 22 || buffer.readUInt32LE(0) !== 0x04034b50) {
    throw new ZipGuardError('El archivo no es un .xlsx válido.')
  }

  let eocd = -1
  const lowest = Math.max(0, buffer.length - 22 - 0xffff)
  for (let i = buffer.length - 22; i >= lowest; i--) {
    if (buffer.readUInt32LE(i) === EOCD_SIGNATURE) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new ZipGuardError('El archivo no es un .xlsx válido.')

  const entries = buffer.readUInt16LE(eocd + 10)
  const directoryOffset = buffer.readUInt32LE(eocd + 16)
  if (entries === 0xffff || directoryOffset === ZIP64_MARKER) {
    throw new ZipGuardError('El archivo es demasiado grande o usa un formato no admitido.')
  }
  if (entries > MAX_ZIP_ENTRIES) throw new ZipGuardError('El archivo contiene demasiados elementos internos.')

  let offset = directoryOffset
  let total = 0
  for (let i = 0; i < entries; i++) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== CENTRAL_SIGNATURE) {
      throw new ZipGuardError('El archivo no es un .xlsx válido.')
    }
    const size = buffer.readUInt32LE(offset + 24)
    if (size === ZIP64_MARKER) {
      throw new ZipGuardError('El archivo es demasiado grande o usa un formato no admitido.')
    }
    total += size
    if (total > MAX_UNCOMPRESSED_BYTES) {
      throw new ZipGuardError('El archivo es demasiado grande una vez descomprimido.')
    }
    offset += 46 + buffer.readUInt16LE(offset + 28) + buffer.readUInt16LE(offset + 30) + buffer.readUInt16LE(offset + 32)
  }
}
