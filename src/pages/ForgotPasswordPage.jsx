import { useState } from 'react'

import AuthLayout from '@/components/AuthLayout'
import { BusyButton, Field } from '@/components/ui'
import { fieldErrors, rules } from '@/lib/validation'
import authService from '@/services/authService'

export default function ForgotPasswordPage() {
  const [contact, setContact] = useState('')
  const [error, setError] = useState('')
  const [failure, setFailure] = useState('')
  const [sent, setSent] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    const problem = rules.contact(contact)
    setError(problem ?? '')
    setFailure('')
    if (problem) return

    setBusy(true)
    try {
      const { message } = await authService.forgotPassword(contact.trim())
      setSent(message)
    } catch (err) {
      if (err.errors) setError(fieldErrors(err.errors).contact ?? err.message)
      else setFailure(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout footnote="We never say whether an account exists for the details you enter.">
      {sent ? (
        <div className="result">
          <span className="result-icon ok" aria-hidden="true">
            ✓
          </span>
          <h2>Check your email</h2>
          <output>{sent}</output>
          <p className="hint">
            The link expires soon and works once. Nothing there? Check your spam folder, or try
            again in a minute.
          </p>
          <button type="button" className="btn btn-ghost btn-block" onClick={() => setSent('')}>
            Try again
          </button>
        </div>
      ) : (
        <>
          <h2>Forgot your password?</h2>
          <p className="sub">
            Enter the email address or mobile number you registered with. We will email you a link
            to choose a new password.
          </p>
          <form onSubmit={submit} noValidate>
            {failure && (
              <p className="notice notice-error" role="alert">
                {failure}
              </p>
            )}
            <Field label="Email or mobile number" error={error} required>
              {(id, aria) => (
                <input
                  {...aria}
                  id={id}
                  className="input"
                  autoComplete="username"
                  value={contact}
                  onChange={(e) => {
                    setContact(e.target.value)
                    setError('')
                  }}
                />
              )}
            </Field>
            <BusyButton className="btn btn-block" type="submit" busy={busy} busyText="Sending…">
              Send reset link
            </BusyButton>
          </form>
        </>
      )}
      <p className="center">
        <a href="/login" className="strong">
          Back to sign in
        </a>
      </p>
    </AuthLayout>
  )
}
