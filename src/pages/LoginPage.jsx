import { useDispatch, useSelector } from 'react-redux'
import { loginUser } from '@/store/slices/authSlice'
import { navigate } from '@/lib/router'
import { useState } from 'react'
import AuthLayout from '@/components/AuthLayout'
import PasswordInput from '@/components/PasswordInput'
import { Field } from '@/components/ui'
export default function LoginPage() {
  const dispatch = useDispatch()
  const { status, error } = useSelector((s) => s.auth)
  const [contact, setContact] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState({})
  const submit = (e) => {
    e.preventDefault()
    const next = {}
    if (!contact.trim()) next.contact = 'Enter your email or mobile number.'
    if (!password) next.password = 'Enter your password.'
    setErrors(next)
    if (Object.keys(next).length === 0)
      dispatch(loginUser({ contact: contact.trim(), password }))
        .unwrap()
        .then(() => navigate('/dashboard'))
        .catch(() => {})
  }
  return (
    <AuthLayout footnote="Your business data stays private to your workspace.">
      <h2>Welcome back</h2>
      <p className="sub">Sign in to your workspace.</p>
      <form onSubmit={submit} noValidate>
        {error && (
          <p className="error" role="alert" style={{ marginBottom: 12 }}>
            {error}
          </p>
        )}
        <Field label="Email or mobile number" error={errors.contact}>
          {(id) => (
            <input
              id={id}
              className="input"
              autoComplete="username"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
            />
          )}
        </Field>
        <Field label="Password" error={errors.password}>
          {(id) => (
            <PasswordInput
              id={id}
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
            />
          )}
        </Field>
        <button className="btn btn-block" type="submit" disabled={status === 'loading'}>
          Sign in
        </button>
      </form>
      <p className="center">
        <a className="btn-link btn" href="#/forgot">
          Forgot password?
        </a>
      </p>
      <p className="center">
        New here?{' '}
        <a href="#/register" className="strong">
          Create an account
        </a>
      </p>
    </AuthLayout>
  )
}
