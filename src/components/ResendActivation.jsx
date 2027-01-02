import { useEffect, useState } from 'react'

import { BusyButton, Field } from '@/components/ui'
import { rules } from '@/lib/validation'
import authService from '@/services/authService'

const WAIT = 60 // matches the API's resend cooldown

/** "Resend activation email". Asks for the email or mobile number when it isn't already known. */
export default function ResendActivation({ contact, startWaiting = false }) {
  const [typed, setTyped] = useState('')
  const [wait, setWait] = useState(startWaiting ? WAIT : 0)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState({})

  useEffect(() => {
    if (!wait) return
    const t = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  const send = async (e) => {
    e.preventDefault()
    const value = (contact ?? typed).trim()
    const invalid = rules.contact(value)
    if (invalid) return setResult({ error: invalid })
    setBusy(true)
    setResult({})
    try {
      const { message } = await authService.resendActivation(value)
      setResult({ message })
      setWait(WAIT)
    } catch (err) {
      setResult({ error: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={send} noValidate className="resend">
      {contact === undefined && (
        <Field label="Your email or mobile number" error={result.error}>
          {(id) => (
            <input
              id={id}
              className="input"
              autoComplete="username"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
            />
          )}
        </Field>
      )}
      <BusyButton
        className="btn btn-ghost btn-block"
        type="submit"
        busy={busy}
        busyText="Sending…"
        disabled={wait > 0}
      >
        {wait > 0 ? `Resend available in ${wait}s` : 'Resend activation email'}
      </BusyButton>
      {contact !== undefined && result.error && (
        <p className="error" role="alert">
          {result.error}
        </p>
      )}
      {result.message && <output className="notice notice-success">{result.message}</output>}
    </form>
  )
}
