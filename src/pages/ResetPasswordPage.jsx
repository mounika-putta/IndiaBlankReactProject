import { useEffect, useState } from 'react'

import AuthLayout from '@/components/AuthLayout'
import PasswordInput from '@/components/PasswordInput'
import { BusyButton, Field } from '@/components/ui'
import useLinkToken from '@/lib/useLinkToken'
import { confirmError, fieldErrors, PASSWORD_HINT, rules } from '@/lib/validation'
import authService from '@/services/authService'

const INVALID = 'This password reset link is not valid. Please request a new one.'

/** Opened from the link in the password reset email. */
export default function ResetPasswordPage() {
  const token = useLinkToken()
  // Keyed by token, so opening another link in the same tab starts afresh.
  return <Reset key={token} token={token} />
}

function Reset({ token }) {
  // The link is checked before any password fields are shown.
  const [state, setState] = useState(
    token ? { status: 'checking' } : { status: 'failed', message: INVALID },
  )
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!token) return
    let current = true
    authService.verifyResetToken(token).then(
      () => current && setState({ status: 'ready' }),
      (e) => current && setState({ status: 'failed', message: e.message }),
    )
    return () => {
      current = false
    }
  }, [token])

  const submit = async (e) => {
    e.preventDefault()
    const problems = {}
    const weak = rules.password(password)
    if (weak) problems.newPassword = weak
    const mismatch = confirmError(password, confirm)
    if (mismatch) problems.confirmPassword = mismatch
    setErrors(problems)
    if (Object.keys(problems).length) return

    setBusy(true)
    try {
      const { message } = await authService.resetPassword({
        token,
        newPassword: password,
        confirmPassword: confirm,
      })
      setState({ status: 'done', message })
    } catch (err) {
      // A code means the link itself stopped working (used, replaced or expired).
      if (err.code?.startsWith('reset_')) setState({ status: 'failed', message: err.message })
      else setErrors(err.errors ? fieldErrors(err.errors) : { form: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout footnote="Reset links work once and expire after a short time.">
      {state.status === 'checking' && (
        <div className="result">
          <h2>Checking your link…</h2>
          <p className="hint">This only takes a moment.</p>
        </div>
      )}

      {state.status === 'ready' && (
        <>
          <h2>Choose a new password</h2>
          <p className="sub">You will use it the next time you sign in.</p>
          <form onSubmit={submit} noValidate>
            {errors.form && (
              <p className="notice notice-error" role="alert">
                {errors.form}
              </p>
            )}
            <Field label="New password" hint={PASSWORD_HINT} error={errors.newPassword} required>
              {(id, aria) => (
                <PasswordInput
                  {...aria}
                  id={id}
                  value={password}
                  onChange={setPassword}
                  autoComplete="new-password"
                />
              )}
            </Field>
            <Field label="Confirm new password" error={errors.confirmPassword} required>
              {(id, aria) => (
                <PasswordInput
                  {...aria}
                  id={id}
                  value={confirm}
                  onChange={setConfirm}
                  autoComplete="new-password"
                />
              )}
            </Field>
            <BusyButton className="btn btn-block" type="submit" busy={busy} busyText="Saving…">
              Reset password
            </BusyButton>
          </form>
        </>
      )}

      {state.status === 'done' && (
        <div className="result">
          <span className="result-icon ok" aria-hidden="true">
            ✓
          </span>
          <h2>Password reset</h2>
          <output>{state.message}</output>
          <a className="btn btn-block" href="/login">
            Sign in now
          </a>
        </div>
      )}

      {state.status === 'failed' && (
        <div className="result">
          <span className="result-icon bad" aria-hidden="true">
            !
          </span>
          <h2>We couldn’t reset your password</h2>
          <p role="alert">{state.message}</p>
          <a className="btn btn-block" href="/forgot">
            Request a new link
          </a>
          <a href="/login" className="strong">
            Back to sign in
          </a>
        </div>
      )}
    </AuthLayout>
  )
}
