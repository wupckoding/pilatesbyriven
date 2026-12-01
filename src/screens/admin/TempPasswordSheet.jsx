import React, { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Copy, MessageCircle } from 'lucide-react'
import { api } from '../../lib/api'
import { waLink } from '../../lib/format'
import { Button } from '../../ui'
import Sheet from '../../ui/Sheet'
import { useToast } from '../../ui/Toast'

/**
 * Una clienta olvidó su contraseña: se genera una temporal, que se muestra una sola vez,
 * para pasársela por WhatsApp. Ella la cambia después desde su perfil.
 */
export default function TempPasswordSheet({ client, onClose }) {
  const toast = useToast()
  const [result, setResult] = useState(null)
  const create = useMutation({
    mutationFn: () => api.post(`/admin/clients/${client.id}/temp-password`),
    onSuccess: setResult,
  })
  const first = (client.fullName || '').trim().split(/\s+/)[0]
  const message = result && `Hola ${first}, te escribo de Pilates by Riven. Tu contraseña temporal para entrar a la app es: ${result.password}\nEntra con tu correo ${result.email} y cámbiala en Perfil › Cambiar contraseña.`
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result.password)
      toast.success('Contraseña copiada')
    } catch {
      toast.error('No se pudo copiar. Selecciónala y cópiala a mano')
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      size="sm"
      title="Contraseña temporal"
      subtitle={result ? 'Solo se muestra esta vez.' : `Para ${client.fullName}`}
      footer={result ? (
        <Button onClick={onClose}>Listo</Button>
      ) : (
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button loading={create.isPending} onClick={() => create.mutate()}>Generar contraseña</Button>
        </>
      )}
    >
      {result ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-line bg-surface p-5 text-center">
            <p className="eyebrow">Contraseña nueva</p>
            <p className="mt-2 select-all font-mono text-[26px] font-semibold tracking-[0.12em] text-ink [overflow-wrap:anywhere]">{result.password}</p>
            <p className="mt-2 text-[13px] text-ink-3 [overflow-wrap:anywhere]">Entra con {result.email}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={Copy} onClick={copy}>Copiar</Button>
            {client.whatsapp && <Button variant="whatsapp" icon={MessageCircle} href={waLink(client.whatsapp, message)}>Enviar por WhatsApp</Button>}
          </div>
          <p className="text-[13px] leading-relaxed text-ink-3">
            La contraseña anterior ya no funciona. Pídele que la cambie en Perfil › Cambiar contraseña apenas entre.
          </p>
        </div>
      ) : (
        <div className="space-y-3 text-sm leading-relaxed text-ink-2">
          <p>Se crea una contraseña nueva para que pueda entrar a la app. Tú se la pasas por WhatsApp.</p>
          <p>Su contraseña actual deja de funcionar y se cierran sus sesiones abiertas.</p>
          {create.isError && <p className="rounded-2xl bg-terracotta-soft px-4 py-3 font-medium text-terracotta" role="alert">{create.error.message}</p>}
        </div>
      )}
    </Sheet>
  )
}
