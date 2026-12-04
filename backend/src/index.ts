import 'dotenv/config'
import express from 'express'
import { pool } from './db'

const app = express()
const PORT = process.env.PORT ?? 3000

app.use(express.json())

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('select 1')
    res.json({
      status: 'ok',
      app_env: process.env.APP_ENV ?? 'local',
      db: true,
    })
  } catch (error) {
    console.error('Database health check failed:', error)
    res.status(503).json({ status: 'error', db: false })
  }
})

const server = app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`)
})

let isShuttingDown = false

process.on('SIGTERM', () => {
  if (isShuttingDown) return
  isShuttingDown = true

  void (async () => {
    try {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()))
      })
    } catch (error) {
      console.error('Error closing HTTP server:', error)
      process.exitCode = 1
    }

    try {
      await pool.end()
    } catch (error) {
      console.error('Error closing database pool:', error)
      process.exitCode = 1
    }
  })()
})