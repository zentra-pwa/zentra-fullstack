import { z } from 'zod'

export interface OutgoingEmail {
  to: string
  subject: string
  html: string
  text: string
}

export interface EmailSender {
  send(email: OutgoingEmail): Promise<void>
}

export class EmailDeliveryError extends Error {
  constructor(
    message: string,
    readonly statusCode?: number,
  ) {
    super(message)
    this.name = 'EmailDeliveryError'
  }
}

export class ResendEmailSender implements EmailSender {
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  async send(email: OutgoingEmail): Promise<void> {
    let response: Response

    try {
      response = await this.fetcher('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${this.apiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ ...email, from: this.from }),
        signal: AbortSignal.timeout(10_000),
      })
    } catch {
      throw new EmailDeliveryError('No se pudo contactar al proveedor de correo.')
    }

    if (!response.ok) {
      throw new EmailDeliveryError(
        'El proveedor de correo rechazó el envío.',
        response.status,
      )
    }

    let result: unknown
    try {
      result = await response.json()
    } catch {
      throw new EmailDeliveryError('El proveedor devolvió una respuesta inválida.')
    }

    if (
      typeof result !== 'object'
      || result === null
      || !('id' in result)
      || typeof result.id !== 'string'
    ) {
      throw new EmailDeliveryError('El proveedor devolvió una respuesta inválida.')
    }
  }
}

export function createResendEmailSenderFromEnv(
  env: NodeJS.ProcessEnv = process.env,
  fetcher: typeof fetch = fetch,
): ResendEmailSender {
  const apiKey = env.RESEND_API_KEY?.trim()
  const from = env.EMAIL_FROM?.trim()

  if (!apiKey || !from) {
    throw new Error('RESEND_API_KEY and EMAIL_FROM are required.')
  }

  if (!z.string().email().safeParse(from).success) {
    throw new Error('EMAIL_FROM must be a valid email address.')
  }

  return new ResendEmailSender(apiKey, from, fetcher)
}
