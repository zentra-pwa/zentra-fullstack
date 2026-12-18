// Fuente única de verdad de la plantilla: de aquí salen la hoja de Excel, el lector y las pruebas.

export const TEMPLATE_VERSION = 1
export const TEMPLATE_SUBJECT = `zentra-plantilla-empleados-v${TEMPLATE_VERSION}`
export const DATA_SHEET = 'Empleados'
export const INSTRUCTIONS_SHEET = 'Instrucciones'
export const MAX_IMPORT_ROWS = 500
export const MAX_FILE_BYTES = 1024 * 1024

export type ColumnKind = 'text' | 'date' | 'integer' | 'yesno'

export interface ImportColumn {
  key: ColumnKey
  /** La cabecera de Excel es igual a la clave: se compara de forma exacta. */
  kind: ColumnKind
  required: boolean
  maxLength?: number
  example: string | number | Date
  note: string
}

export const COLUMN_KEYS = [
  'nombres',
  'apellidos',
  'correo',
  'documento_identidad',
  'departamento',
  'cargo',
  'fecha_ingreso',
  'jornada',
  'remoto',
  'ubicacion',
  'telefono',
  'direccion',
  'fecha_nacimiento',
  'dias_disfrutados',
] as const

export type ColumnKey = (typeof COLUMN_KEYS)[number]

export const IMPORT_COLUMNS: readonly ImportColumn[] = [
  { key: 'nombres', kind: 'text', required: true, maxLength: 100, example: 'María Elena',
    note: 'Obligatorio. Hasta 100 caracteres. Debe empezar con una letra.' },
  { key: 'apellidos', kind: 'text', required: true, maxLength: 100, example: 'Pérez Santos',
    note: 'Obligatorio. Hasta 100 caracteres. Debe empezar con una letra.' },
  { key: 'correo', kind: 'text', required: true, maxLength: 254, example: 'maria.perez@empresa.com',
    note: 'Obligatorio. Correo único; se guarda en minúsculas.' },
  { key: 'documento_identidad', kind: 'text', required: true, maxLength: 13, example: '402-3071253-7',
    note: 'Obligatorio. Cédula de 11 dígitos, con o sin guiones. Escríbela como texto.' },
  { key: 'departamento', kind: 'text', required: true, example: 'Tecnología',
    note: 'Obligatorio. Debe existir en el sistema.' },
  { key: 'cargo', kind: 'text', required: true, example: 'Analista',
    note: 'Obligatorio. Debe existir dentro del departamento indicado.' },
  { key: 'fecha_ingreso', kind: 'date', required: true, example: new Date(Date.UTC(2024, 0, 15)),
    note: 'Obligatorio. Fecha de Excel (no texto). No puede ser futura.' },
  { key: 'jornada', kind: 'text', required: false, example: 'Tiempo completo',
    note: 'Opcional si solo hay una jornada activa; en ese caso se asigna sola.' },
  { key: 'remoto', kind: 'yesno', required: false, example: 'No',
    note: 'Opcional. Sí o No (por defecto No). Si es Sí, deja la ubicación vacía.' },
  { key: 'ubicacion', kind: 'text', required: false, example: 'Oficina central',
    note: 'Opcional si solo hay una ubicación activa y el empleado no es remoto.' },
  { key: 'telefono', kind: 'text', required: false, maxLength: 20, example: '+1 809 555 0101',
    note: 'Opcional. Hasta 20 caracteres; puede empezar con +.' },
  { key: 'direccion', kind: 'text', required: false, maxLength: 255, example: 'Calle 1 #23, Santo Domingo',
    note: 'Opcional. Hasta 255 caracteres.' },
  { key: 'fecha_nacimiento', kind: 'date', required: false, example: new Date(Date.UTC(1990, 3, 15)),
    note: 'Opcional. Fecha de Excel. El empleado debe tener 18 años o más.' },
  { key: 'dias_disfrutados', kind: 'integer', required: false, example: 0,
    note: 'Opcional. Días de vacaciones ya tomados en el año de servicio actual (por defecto 0).' },
]

export function getColumn(key: ColumnKey): ImportColumn {
  const column = IMPORT_COLUMNS.find((candidate) => candidate.key === key)
  if (!column) throw new Error(`Columna desconocida: ${key}`)
  return column
}
