import multer from 'multer'
import { MAX_FILE_BYTES } from '../employees/import-columns'

// El archivo vive en memoria (máx. 1 MB) y no se escribe a disco.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 0, parts: 2 },
})

export const uploadXlsx = upload.single('file')
