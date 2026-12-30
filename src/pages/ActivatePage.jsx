import { useEffect, useState } from 'react'

import AuthLayout from '@/components/AuthLayout'
import ResendActivation from '@/components/ResendActivation'
import { navigate } from '@/lib/router'
import useHashToken from '@/lib/useHashToken'
import authService from '@/services/authService'

// A link can be used once, so the same token is only ever sent once (effects run twice in StrictMode).
const attempts = new Map()
const activateOnce = (token) => {
  if (!attempts.has(token)) {
    const attempt = authService.activate(token)
    attempts.set(token, attempt)
    // Forget network failures so reloading the screen can try again.
    attempt.catch((e) => e.status === 0 && attempts.delete(token))
  }
  return attempts.get(token)
}

/** Opened from the link in the activation email. */
export default function ActivatePage() {
  const token = useHashToken()
  // Keyed by token, so opening another link in the same tab starts afresh.
  return <Activation key={token} token={token} />
}

function Activation({ token }) {
  const [state, setState] = useState(
    token
      ? { status: 'working' }
      : {
          status: 'failed',
          message: 'This activation link is not valid. Please request a new activation link.',
        },
  )

  useEffect(() => {
    if (!token) return
    let current = true
    activateOnce(token).then(
      ({ message }) => {
        if (current) setState({ status: 'done', message })
      },
      (e) => current && setState({ status: 'failed', message: e.message, code: e.code }),
    )
    return () => {
      current = false
    }
  }, [token])

  useEffect(() => {
    if (state.status !== 'done') return
    const t = setTimeout(() => navigate('/login'), 4000)
    return () => clearTimeout(t)
  }, [state.status])

  return (
    <AuthLayout footnote="Verifying your email keeps your account secure.">
      {state.status === 'working' && (
        <div className="result">
          <h2>Activating your account…</h2>
          <p className="hint">This only takes a moment.</p>
        </div>
      )}

      {state.status === 'done' && (
        <div className="result">
          <span className="result-icon ok" aria-hidden="true">
            ✓
          </span>
          <h2>Account activated</h2>
          <output>{state.message}</output>
          <p className="hint">Taking you to the sign-in screen…</p>
          <a className="btn btn-block" href="#/login">
            Sign in now
          </a>
        </div>
      )}

      {state.status === 'failed' && (
        <>
          <div className="result">
            <span className="result-icon bad" aria-hidden="true">
              !
            </span>
            <h2>We couldn’t activate your account</h2>
            <p role="alert">{state.message}</p>
          </div>
          {state.code !== 'activation_used' && <ResendActivation />}
          <p className="center">
            <a href="#/login" className="strong">
              Go to sign in
            </a>
          </p>
        </>
      )}
    </AuthLayout>
  )
}
