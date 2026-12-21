import type { OutgoingEmail } from './resend-email'

const SUPPORT_EMAIL = 'soporte@zentra.com'

interface AccountEmailContent {
  to: string
  name: string
  link: string
  subject: string
  title: string
  description: string
  actionLabel: string
  securityNote: string
  /** false cuando el enlace es una página normal y no un token de un solo uso. */
  oneTimeLink?: boolean
  /** Si viene, el correo muestra el código en lugar del botón; `link` solo sirve para el logo. */
  code?: string
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function createAccountEmail({
  to,
  name,
  link,
  subject,
  title,
  description,
  actionLabel,
  securityNote,
  oneTimeLink = true,
  code,
}: AccountEmailContent): OutgoingEmail {
  const safeName = escapeHtml(name)
  const safeLink = escapeHtml(link)
  const safeLogoUrl = escapeHtml(new URL('/zentra-symbol.png', link).toString())
  const safeTitle = escapeHtml(title)
  const safeDescription = escapeHtml(description)
  const safeActionLabel = escapeHtml(actionLabel)
  const safeSecurityNote = escapeHtml(securityNote)
  const year = new Date().getFullYear()
  const text = [
    `Hola ${name},`,
    '',
    description,
    '',
    code ? `${actionLabel}: ${code}` : `${actionLabel}: ${link}`,
    '',
    ...(oneTimeLink ? ['Este enlace solo puede utilizarse una vez y vence después de un tiempo limitado.', ''] : []),
    securityNote,
    '',
    `¿Necesitas ayuda? Escríbenos a ${SUPPORT_EMAIL}.`,
    '',
    `© ${year} Zentra. Todos los derechos reservados.`,
  ].join('\n')
  const actionHtml = code
    ? `<p style="margin:0 0 8px;font-size:13px;color:#496b83">${safeActionLabel}</p><p style="margin:0;font-size:32px;font-weight:700;letter-spacing:8px;color:#17334f">${escapeHtml(code)}</p>`
    : `<a href="${safeLink}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:14px 24px;border-radius:6px;background-color:#17334f;color:#ffffff;font-size:15px;font-weight:600;line-height:1.4;text-align:center;text-decoration:none">${safeActionLabel}</a>`
  const html = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8"/>
    <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
    <meta name="x-apple-disable-message-reformatting"/>
    <meta name="format-detection" content="telephone=no,address=no,email=no,date=no,url=no"/>
    <title>${safeTitle} - Zentra</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f5f8fa;font-family:Arial,Helvetica,sans-serif;color:#17334f">
    <div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0">${safeTitle} - Zentra</div>
    <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="background-color:#f5f8fa">
      <tbody>
        <tr>
          <td align="center" style="padding:32px 16px">
            <table role="presentation" width="560" border="0" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;background-color:#ffffff;border:1px solid #e3eaf0;border-radius:12px;overflow:hidden">
              <tbody>
                <tr>
                  <td style="padding:24px 36px;border-top:4px solid #87cbf8;border-bottom:1px solid #e8eef3">
                    <table role="presentation" border="0" cellpadding="0" cellspacing="0">
                      <tbody>
                        <tr>
                          <td valign="middle" style="padding-right:10px">
                            <img src="${safeLogoUrl}" width="36" height="36" alt="" style="display:block;border:0;outline:none;text-decoration:none"/>
                          </td>
                          <td valign="middle" style="font-size:17px;font-weight:700;letter-spacing:1.5px;color:#17334f">ZENTRA</td>
                        </tr>
                      </tbody>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding:36px 36px 32px">
                    <h1 style="margin:0 0 20px;font-size:27px;font-weight:700;line-height:1.25;letter-spacing:-0.4px;color:#17334f">${safeTitle}</h1>
                    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#17334f">Hola <strong>${safeName}</strong>,</p>
                    <p style="margin:0 0 26px;font-size:15px;line-height:1.7;color:#496b83">${safeDescription}</p>
                    <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tbody>
                        <tr>
                          <td style="padding:0 0 25px">
                            ${actionHtml}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                    <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">
                      <tbody>
                        <tr>
                          <td style="padding:14px 16px;border-left:3px solid #87cbf8;background-color:#f5f8fa;font-size:13px;line-height:1.6;color:#496b83">${safeSecurityNote}${oneTimeLink ? ' Este enlace es de un solo uso y vence después de un tiempo limitado.' : ''}</td>
                        </tr>
                      </tbody>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding:20px 36px;background-color:#f5f8fa;border-top:1px solid #e8eef3">
                    <p style="margin:0 0 6px;font-size:12px;line-height:1.6;color:#496b83">¿Necesitas ayuda? <a href="mailto:${SUPPORT_EMAIL}" style="color:#17334f;text-decoration:none;font-weight:600">${SUPPORT_EMAIL}</a></p>
                    <p style="margin:0;font-size:11px;line-height:1.6;color:#496b83">© ${year} Zentra. Todos los derechos reservados.</p>
                  </td>
                </tr>
              </tbody>
            </table>
          </td>
        </tr>
      </tbody>
    </table>
  </body>
</html>`

  return { to, subject, text, html }
}

export function createActivationEmail(
  to: string,
  name: string,
  link: string,
): OutgoingEmail {
  return createAccountEmail({
    to,
    name,
    link,
    subject: 'Activa tu cuenta de Zentra',
    title: 'Activa tu cuenta',
    description: 'Para acceder a Zentra, activa tu cuenta y crea una contraseña con el botón de abajo.',
    actionLabel: 'Activar cuenta',
    securityNote: 'Si no esperabas esta invitación, puedes ignorar este correo.',
  })
}

export function createPasswordResetCodeEmail(
  to: string,
  name: string,
  code: string,
  link: string,
): OutgoingEmail {
  return createAccountEmail({
    to,
    name,
    link,
    code,
    subject: 'Tu código para restablecer la contraseña de Zentra',
    title: 'Restablece tu contraseña',
    description: 'Recibimos una solicitud para restablecer la contraseña de tu cuenta de Zentra. Escribe este código en la pantalla donde lo pediste.',
    actionLabel: 'Código de verificación',
    securityNote: 'El código vence en poco tiempo y solo puede usarse una vez. No lo compartas con nadie. Si no lo solicitaste, ignora este correo: tu contraseña no cambiará.',
    oneTimeLink: false,
  })
}

export function createPasswordChangedEmail(
  to: string,
  name: string,
  link: string,
): OutgoingEmail {
  return createAccountEmail({
    to,
    name,
    link,
    subject: 'Tu contraseña de Zentra cambió',
    title: 'Contraseña actualizada',
    description: 'La contraseña de tu cuenta de Zentra se acaba de cambiar y se cerraron las sesiones abiertas en otros dispositivos.',
    actionLabel: 'Restablecer contraseña',
    securityNote: 'Si no fuiste tú, restablece tu contraseña de inmediato y avisa a soporte.',
    oneTimeLink: false,
  })
}
