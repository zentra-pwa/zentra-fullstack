import { Kysely, PostgresDialect } from 'kysely'
import { Pool } from 'pg'
import type { DB } from './db-types'

const databaseUrl = process.env.DATABASE_URL

if (!databaseUrl) {
  throw new Error('DATABASE_URL is required to connect to the database.')
}

let parsedUrl: URL

try {
  parsedUrl = new URL(databaseUrl)
} catch {
  throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL.')
}

if (!['postgres:', 'postgresql:'].includes(parsedUrl.protocol)) {
  throw new Error('DATABASE_URL must use the postgres or postgresql protocol.')
}

const host = parsedUrl.searchParams.get('host') ?? parsedUrl.hostname
const normalizedHost = host.toLowerCase().replace(/^\[|\]$/g, '')
const isLocalHost = ['localhost', '127.0.0.1', '::1'].includes(normalizedHost)

for (const parameter of ['ssl', 'sslmode', 'sslcert', 'sslkey', 'sslrootcert']) {
  parsedUrl.searchParams.delete(parameter)
}

const ca = process.env.DATABASE_CA_CERT

export const pool = new Pool({
  connectionString: parsedUrl.toString(),
  ssl: isLocalHost ? false : { rejectUnauthorized: true, ...(ca ? { ca } : {}) },
})

export const db = new Kysely<DB>({
  dialect: new PostgresDialect({ pool }),
})
