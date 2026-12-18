// Confere a chave da API do App Store Connect sem mostrar nenhum valor secreto.
// Uso: node scripts/asc-check.mjs <caminho-do-.p8>   (ASC_KEY_ID e ASC_ISSUER_ID no ambiente)
import { createPrivateKey, sign } from 'node:crypto'
import { readFileSync } from 'node:fs'

const keyId = process.env.ASC_KEY_ID || ''
const issuer = process.env.ASC_ISSUER_ID || ''
const pem = readFileSync(process.argv[2], 'utf8')
const fail = (msg) => { console.log(`::error::${msg}`); process.exitCode = 1 }

console.log(`ASC_KEY_ID: ${keyId.length} caracteres, formato ${/^[A-Z0-9]{10}$/.test(keyId) ? 'ok' : 'ERRADO'}`)
console.log(`ASC_ISSUER_ID: ${issuer.length} caracteres, formato ${/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(issuer) ? 'ok' : 'ERRADO'}`)
console.log(`ASC_KEY_P8: ${pem.split('\n').length} linhas, BEGIN ${pem.includes('-----BEGIN PRIVATE KEY-----') ? 'ok' : 'FALTA'}, END ${pem.includes('-----END PRIVATE KEY-----') ? 'ok' : 'FALTA'}`)
if (!/^[A-Z0-9]{10}$/.test(keyId)) fail('ASC_KEY_ID não tem o formato de um ID de chave (10 letras maiúsculas e números, sem espaços).')
if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(issuer)) fail('ASC_ISSUER_ID não tem o formato de um Issuer ID (xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx, sem espaços).')

let key
try { key = createPrivateKey(pem) } catch (e) { fail(`ASC_KEY_P8 não é uma chave válida (${e.code || e.message}). Cole o arquivo .p8 inteiro, com as linhas BEGIN e END.`) }

if (key && !process.exitCode) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const head = b64({ alg: 'ES256', kid: keyId, typ: 'JWT' })
  const body = b64({ iss: issuer, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })
  const sig = sign('sha256', Buffer.from(`${head}.${body}`), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')
  const res = await fetch('https://api.appstoreconnect.apple.com/v1/apps?limit=5&fields[apps]=bundleId', {
    headers: { Authorization: `Bearer ${head}.${body}.${sig}` },
  })
  const json = await res.json().catch(() => ({}))
  console.log(`API do App Store Connect: HTTP ${res.status}`)
  if (res.ok) console.log(`Apps visíveis: ${(json.data || []).map((a) => a.attributes.bundleId).join(', ') || 'nenhum'}`)
  else fail(`A Apple recusou a chave: HTTP ${res.status} ${(json.errors || []).map((e) => `${e.code}: ${e.detail}`).join(' | ')}`)
}
