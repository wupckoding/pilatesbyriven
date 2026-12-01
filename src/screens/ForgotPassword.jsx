import React, { useEffect, useState } from 'react'
import { ArrowLeft, Eye, EyeOff, KeyRound, MailCheck } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { Button, Field, Input } from '../ui'
import { useToast } from '../ui/Toast'

const WAIT = 60

/**
 * Olvidé mi contraseña, en dos pasos: pedir el código al correo y, con él, elegir una contraseña nueva.
 * Al terminar, la clienta queda con la sesión iniciada.
 */
export default function ForgotPassword({ initialEmail = '', onBack }) {
  const { resetPassword } = useAuth()
  const toast = useToast()
  const [step, setStep] = useState('email') // email | code
  const [email, setEmail] = useState(initialEmail)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(0)
  const fieldError = (name) => (error?.data?.field === name ? error.message : undefined)

  useEffect(() => {
    if (wait <= 0) return undefined
    const id = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(id)
  }, [wait])

  const request = async (e) => {
    e?.preventDefault()
    if (busy || wait > 0) return
    setBusy(true)
    setError(null)
    try {
      await api.post('/auth/forgot-password', { email })
      if (step === 'code') toast.success('Si el correo tiene cuenta, te enviamos un código nuevo')
      setStep('code')
      setCode('')
      setWait(WAIT)
    } catch (err) {
      setError(err)
    } finally {
      setBusy(false)
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    if (busy) return
    if (code.length !== 6) return setError({ message: 'El código tiene 6 dígitos', data: { field: 'code' } })
    if (password.length < 8) return setError({ message: 'La contraseña debe tener al menos 8 caracteres', data: { field: 'newPassword' } })
    setBusy(true)
    setError(null)
    try {
      await resetPassword(email, code, password)
      toast.success('Contraseña cambiada')
    } catch (err) {
      setError(err)
      setBusy(false)
    }
  }

  const back = (
    <button
      type="button"
      onClick={step === 'code' ? () => { setStep('email'); setError(null) } : onBack}
      className="mb-6 inline-flex min-h-[44px] items-center gap-1.5 self-start text-[13px] font-semibold text-ink-2 hover:text-ink"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {step === 'code' ? 'Cambiar correo' : 'Volver a iniciar sesión'}
    </button>
  )
  const generic = error && !error.data?.field && (
    <p className="rounded-2xl bg-terracotta-soft px-4 py-3 text-sm font-medium text-terracotta" role="alert">{error.message}</p>
  )

  if (step === 'email') {
    return (
      <>
        {back}
        <span className="mb-6 inline-flex h-14 w-14 items-center justify-center rounded-full bg-clay-soft text-clay-deep">
          <KeyRound className="h-6 w-6" aria-hidden="true" />
        </span>
        <h1 className="display text-[38px] text-ink">Recupera tu acceso</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
          Escribe el correo de tu cuenta y te enviamos un código para elegir una contraseña nueva.
        </p>
        <form onSubmit={request} className="mt-7 space-y-4" noValidate>
          <Field label="Correo electrónico" error={fieldError('email')}>
            <Input type="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(null) }} autoComplete="email" inputMode="email" autoCapitalize="none" autoFocus required />
          </Field>
          {generic}
          <Button type="submit" size="lg" block loading={busy} disabled={!email.trim()} className="!mt-6">Enviar código</Button>
        </form>
      </>
    )
  }

  return (
    <>
      {back}
      <span className="mb-6 inline-flex h-14 w-14 items-center justify-center rounded-full bg-clay-soft text-clay-deep">
        <MailCheck className="h-6 w-6" aria-hidden="true" />
      </span>
      <h1 className="display text-[38px] text-ink">Revisa tu correo</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
        Si <span className="font-semibold text-ink [overflow-wrap:anywhere]">{email.trim().toLowerCase()}</span> tiene
        una cuenta, le enviamos un código de 6 dígitos. Vence en 15 minutos.
      </p>
      <form onSubmit={submit} className="mt-7 space-y-4" noValidate>
        <Field label="Código del correo" htmlFor="reset-code" error={fieldError('code')}>
          <Input
            id="reset-code"
            value={code}
            onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(null) }}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]*"
            maxLength={6}
            placeholder="······"
            autoFocus
            aria-invalid={fieldError('code') ? true : undefined}
            className="text-center font-semibold tracking-[0.5em] !text-[24px]"
          />
        </Field>
        <Field label="Contraseña nueva" htmlFor="reset-password" hint="Mínimo 8 caracteres." error={fieldError('newPassword')}>
          <div className="relative">
            <Input
              id="reset-password"
              aria-invalid={fieldError('newPassword') ? true : undefined}
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(null) }}
              autoComplete="new-password"
              className="pr-12"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              className="absolute right-1.5 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-ink-3 hover:text-ink"
            >
              {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
            </button>
          </div>
        </Field>
        {generic}
        <Button type="submit" size="lg" block loading={busy} className="!mt-6">Cambiar contraseña y entrar</Button>
      </form>

      <div className="mt-6 space-y-1 text-center text-sm text-ink-3">
        <p>¿No llegó? Revisa la carpeta de spam o promociones.</p>
        <button
          type="button"
          onClick={request}
          disabled={wait > 0 || busy}
          className="inline-flex min-h-[44px] items-center font-semibold text-clay-deep underline underline-offset-2 disabled:text-ink-3 disabled:no-underline"
        >
          {wait > 0 ? `Enviar otro código en ${wait} s` : 'Enviar otro código'}
        </button>
      </div>
    </>
  )
}
