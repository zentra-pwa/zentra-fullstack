interface ApiErrorBody {
  error?: {
    message?: string
  }
}

export const CONNECTION_ERROR = 'No se pudo conectar con el servidor. Inténtalo de nuevo.'

export async function getErrorMessage(response: Response): Promise<string> {
  const fallback = 'No se pudo completar la solicitud.'
  try {
    const body = await response.json() as ApiErrorBody
    return body.error?.message ?? fallback
  } catch {
    return fallback
  }
}
