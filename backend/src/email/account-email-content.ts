import type { OutgoingEmail } from './resend-email'

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function createActivationEmail(
  to: string,
  name: string,
  link: string,
): OutgoingEmail {
  const safeName = escapeHtml(name)
  const safeLink = escapeHtml(link)

  return {
    to,
    subject: 'Activa tu cuenta de Zentra',
    text: `Hola ${name},\n\nPara activar tu cuenta de Zentra, abre este enlace:\n${link}\n\nSi no esperabas este correo, puedes ignorarlo.`,
    html: `<p>Hola ${safeName},</p><p>Para activar tu cuenta de Zentra, abre este enlace:</p><p><a href="${safeLink}">Activar cuenta</a></p><p>Si no esperabas este correo, puedes ignorarlo.</p>`,
  }
}

export function createPasswordResetEmail(
  to: string,
  name: string,
  link: string,
): OutgoingEmail {
  const safeName = escapeHtml(name)
  const safeLink = escapeHtml(link)

  return {
    to,
    subject: 'Restablece tu contraseña de Zentra',
    text: `Hola ${name},\n\nPara elegir una contraseña nueva, abre este enlace:\n${link}\n\nSi no solicitaste el cambio, puedes ignorar este correo.`,
    html: `<p>Hola ${safeName},</p><p>Para elegir una contraseña nueva, abre este enlace:</p><p><a href="${safeLink}">Restablecer contraseña</a></p><p>Si no solicitaste el cambio, puedes ignorar este correo.</p>`,
  }
}
