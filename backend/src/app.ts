import express, { type ErrorRequestHandler } from 'express'
import helmet from 'helmet'
import { MulterError } from 'multer'
import { ZodError } from 'zod'
import type { ApiRouterOptions } from './routes'
import { createApiRouter } from './routes'
import { HttpError } from './errors/http-error'
import { EmailDeliveryError } from './email/resend-email'
import type { TrustProxySetting } from './config/trust-proxy'

export interface AppOptions extends ApiRouterOptions {
  appEnv: string
  checkDatabase(): Promise<void>
  commit?: string
  /** Proxies de confianza delante del backend; define qué IP ve el rate limiting. */
  trustProxy?: TrustProxySetting
}

const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({
      error: { code: error.code, message: error.message },
    })
    return
  }

  if (error instanceof MulterError) {
    const tooLarge = error.code === 'LIMIT_FILE_SIZE'
    res.status(tooLarge ? 413 : 400).json({
      error: tooLarge
        ? { code: 'file_too_large', message: 'El archivo supera el tamaño máximo de 1 MB.' }
        : { code: 'invalid_upload', message: 'Sube un solo archivo .xlsx en el campo «file».' },
    })
    return
  }

  if (error instanceof EmailDeliveryError) {
    res.status(502).json({
      error: { code: 'email_delivery_failed', message: 'No se pudo enviar el correo.' },
    })
    return
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      error: { code: 'invalid_request', message: 'Solicitud inválida.' },
    })
    return
  }

  if (error instanceof SyntaxError && 'status' in error && error.status === 400) {
    res.status(400).json({
      error: { code: 'invalid_json', message: 'El cuerpo JSON no es válido.' },
    })
    return
  }

  console.error(
    'Unhandled API error:',
    error instanceof Error ? error.name : 'UnknownError',
  )
  res.status(500).json({
    error: { code: 'internal_error', message: 'Error interno del servidor.' },
  })
}

export function createApp(options: AppOptions): express.Express {
  const app = express()

  app.disable('x-powered-by')
  app.set('trust proxy', options.trustProxy ?? false)
  app.use(helmet())

  app.use(express.json({ limit: '16kb' }))

  app.get('/api/health', async (_req, res) => {
    try {
      await options.checkDatabase()
      res.json({
        status: 'ok',
        app_env: options.appEnv,
        commit: options.commit ?? null,
        db: true,
      })
    } catch (error) {
      console.error('Database health check failed:', error)
      res.status(503).json({ status: 'error', db: false })
    }
  })

  app.use('/api', createApiRouter(options))
  app.use(errorHandler)

  return app
}
