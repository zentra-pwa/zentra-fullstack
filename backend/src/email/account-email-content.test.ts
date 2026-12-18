import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createActivationEmail,
  createPasswordResetEmail,
} from './account-email-content'

test('activation email renders the branded Spanish template and escapes dynamic HTML', () => {
  const link = 'https://zentra.example/activate-account?token=abc&next=<script>'
  const email = createActivationEmail(
    'employee@example.com',
    'Ana <script>alert("x")</script>',
    link,
  )

  assert.equal(email.subject, 'Activa tu cuenta de Zentra')
  assert.match(email.html, /<html lang="es">/)
  assert.match(email.html, /src="https:\/\/zentra\.example\/zentra-symbol\.png" width="36" height="36"/)
  assert.doesNotMatch(email.html, /resend-attachments\.s3\.amazonaws\.com/)
  assert.match(email.html, /href="https:\/\/zentra\.example\/activate-account\?token=abc&amp;next=&lt;script&gt;"/)
  assert.doesNotMatch(email.html, /copia y pega este enlace|>\s*https:\/\/zentra\.example\/activate-account\?/)
  assert.match(email.html, /Ana &lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt;/)
  assert.match(email.html, />Activar cuenta<\/a>/)
  assert.ok(email.text.includes(`Activar cuenta: ${link}`))
})

test('password reset email explains the action and what happens if it was not requested', () => {
  const link = 'https://zentra.example/reset-password?token=abc'
  const email = createPasswordResetEmail(
    'employee@example.com',
    'Ana',
    link,
  )

  assert.equal(email.subject, 'Restablece tu contraseña de Zentra')
  assert.match(email.html, /Restablece tu contraseña/)
  assert.match(email.html, /Tu contraseña actual no cambiará/)
  assert.match(email.html, /href="https:\/\/zentra\.example\/reset-password\?token=abc"/)
  assert.doesNotMatch(email.html, /copia y pega este enlace|>\s*https:\/\/zentra\.example\/reset-password\?/)
  assert.ok(email.text.includes(`Restablecer contraseña: ${link}`))
  assert.match(email.text, /Tu contraseña actual no cambiará/)
})
