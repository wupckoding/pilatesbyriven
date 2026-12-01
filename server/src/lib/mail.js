import { appendFileSync } from 'fs'
import { config } from '../config.js'

/** Mensajes capturados en modo 'capture' (pruebas y desarrollo). */
export const outbox = []

let transport
async function smtp() {
  if (!transport) {
    const { default: nodemailer } = await import('nodemailer')
    transport = nodemailer.createTransport({
      host: config.mail.host,
      port: config.mail.port,
      secure: config.mail.port === 465,
      auth: config.mail.user ? { user: config.mail.user, pass: config.mail.pass } : undefined,
      connectionTimeout: 10_000,
      socketTimeout: 15_000,
    })
  }
  return transport
}

export const mailEnabled = () => config.mail.mode !== 'off'

/** Envía un correo. Lanza si el servidor de correo lo rechaza. */
export async function sendMail({ to, subject, text, html }) {
  if (config.mail.mode === 'off') throw new Error('Correo saliente no configurado')
  if (config.mail.mode === 'capture') {
    outbox.push({ to, subject, text, html, at: new Date() })
    if (outbox.length > 200) outbox.shift()
    if (!config.isTest) console.log(`[correo → ${to}] ${subject}\n${text}`)
    // Desarrollo: además se anotan en un archivo, para leer el código sin mirar la consola.
    if (process.env.MAIL_CAPTURE_FILE) {
      try { appendFileSync(process.env.MAIL_CAPTURE_FILE, `${new Date().toISOString()}\t${to}\t${subject}\n`) } catch { /* solo ayuda de desarrollo */ }
    }
    return
  }
  await (await smtp()).sendMail({ from: config.mail.from, to, subject, text, html })
}

const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

const firstName = (name) => (name || '').trim().split(/\s+/)[0]
const SERIF = "Georgia,'Times New Roman',serif"
const SANS = "'Helvetica Neue',Helvetica,Arial,sans-serif"

/**
 * Plantilla de los correos con código: cabecera de marca, ilustración, título, código grande y pie.
 * Tablas y estilos en línea, que es lo que entienden Gmail, Outlook y el correo del iPhone.
 */
function codeMail({ preheader, art, title, hello, lead, code, minutes, note }) {
  const url = config.publicUrl
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:0;background:#F5F0E8;font-family:${SANS};color:#2B221D;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#F5F0E8">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F0E8"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">
<tr><td align="center" bgcolor="#231B17" style="background:#231B17;border-radius:24px 24px 0 0;padding:34px 24px 30px">
  <div style="font-size:10px;line-height:14px;letter-spacing:5px;font-weight:bold;color:#C19C80;padding-left:5px">PILATES BY</div>
  <img src="${url}/mail/logo.png" width="150" height="27" alt="RIVEN" style="display:block;margin:10px auto 0;border:0;font-family:${SERIF};font-size:26px;letter-spacing:6px;color:#FFFFFF">
</td></tr>
<tr><td align="center" bgcolor="#FFFDFA" style="background:#FFFDFA;padding:36px 32px 8px">
  <img src="${url}/mail/${art}.png" width="88" height="88" alt="" style="display:block;margin:0 auto;border:0">
  <h1 style="margin:22px 0 0;font-family:${SERIF};font-weight:normal;font-size:30px;line-height:36px;color:#2B221D">${escapeHtml(title)}</h1>
  <p style="margin:18px 0 0;font-size:16px;line-height:25px;color:#5C5047">${escapeHtml(hello)}<br>${escapeHtml(lead)}</p>
</td></tr>
<tr><td align="center" bgcolor="#FFFDFA" style="background:#FFFDFA;padding:20px 32px 8px">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr>
    <td align="center" bgcolor="#F5F0E8" style="background:#F5F0E8;border:1px solid #E7DCCD;border-radius:18px;padding:22px 12px">
      <div style="font-size:11px;line-height:14px;letter-spacing:3px;font-weight:bold;color:#8A6548">TU CÓDIGO</div>
      <div style="margin-top:10px;font-family:${SERIF};font-size:40px;line-height:46px;letter-spacing:10px;padding-left:10px;color:#2B221D">${escapeHtml(code)}</div>
    </td>
  </tr></table>
  <p style="margin:16px 0 0;font-size:14px;line-height:21px;color:#6B5F56">Vence en <strong style="color:#2B221D">${minutes} minutos</strong> y solo sirve una vez.</p>
</td></tr>
<tr><td bgcolor="#FFFDFA" style="background:#FFFDFA;border-radius:0 0 24px 24px;padding:20px 32px 34px">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr>
    <td style="border-top:1px solid #EFE6DA;padding-top:20px;font-size:13px;line-height:20px;color:#6B5F56" align="center">${escapeHtml(note)}</td>
  </tr></table>
</td></tr>
<tr><td align="center" style="padding:24px 16px 0;font-size:12px;line-height:19px;color:#8B7F75">
  <div style="font-size:10px;letter-spacing:3px;font-weight:bold;color:#8A6548">STRENGTH · CONTROL · ELEGANCE</div>
  <div style="margin-top:10px">Pilates by Riven · Escazú, Costa Rica</div>
  <div>Este es un mensaje automático: nadie del estudio te pedirá este código.</div>
</td></tr>
</table></td></tr></table></body></html>`
}

/** Correo con el código de verificación de cuenta. */
export function verificationMail({ to, name, code, minutes }) {
  const first = firstName(name)
  const hello = first ? `Hola, ${first}:` : 'Hola:'
  const text = [
    hello, '',
    `Tu código para confirmar tu correo en Pilates by Riven es: ${code}`, '',
    `Vence en ${minutes} minutos. Si no creaste una cuenta, ignora este mensaje.`,
  ].join('\n')
  const html = codeMail({
    preheader: `Tu código es ${code}. Vence en ${minutes} minutos.`,
    art: 'mail',
    title: 'Confirma tu correo',
    hello: first ? `Hola, ${first}. ¡Qué gusto tenerte aquí!` : 'Hola. ¡Qué gusto tenerte aquí!',
    lead: 'Escribe este código en la app para activar tu cuenta y reservar tu primera clase.',
    code,
    minutes,
    note: 'Si no creaste una cuenta en Pilates by Riven, ignora este mensaje.',
  })
  return { to, subject: `${code} es tu código de Pilates by Riven`, text, html }
}

/** Correo con el código para cambiar una contraseña olvidada. */
export function resetMail({ to, name, code, minutes }) {
  const first = firstName(name)
  const hello = first ? `Hola, ${first}:` : 'Hola:'
  const text = [
    hello, '',
    `Tu código para cambiar tu contraseña en Pilates by Riven es: ${code}`, '',
    `Vence en ${minutes} minutos. Si no pediste cambiarla, ignora este mensaje: tu contraseña sigue igual.`,
  ].join('\n')
  const html = codeMail({
    preheader: `Tu código es ${code}. Vence en ${minutes} minutos.`,
    art: 'lock',
    title: 'Cambia tu contraseña',
    hello: first ? `Hola, ${first}.` : 'Hola.',
    lead: 'Recibimos tu pedido para entrar de nuevo a tu cuenta. Escribe este código en la app y elige una contraseña nueva.',
    code,
    minutes,
    note: 'Si no pediste cambiarla, ignora este mensaje: tu contraseña sigue igual.',
  })
  return { to, subject: `${code} es tu código para cambiar tu contraseña`, text, html }
}
