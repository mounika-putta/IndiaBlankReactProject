import { useDispatch } from 'react-redux'
import { registerUser } from '@/store/slices/authSlice'
import { navigate } from '@/lib/router'
import { useState } from 'react'
import AuthLayout from '@/components/AuthLayout'
import PasswordInput from '@/components/PasswordInput'
import { Field } from '@/components/ui'
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE = /^\+?[\d\s-]{9,15}$/
export default function RegisterPage() {
  const dispatch = useDispatch()
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState({})
  const submit = (e) => {
    e.preventDefault()
    const next = {}
    if (!name.trim()) next.name = 'Please tell us your name.'
    if (!EMAIL.test(contact.trim()) && !PHONE.test(contact.trim()))
      next.contact = 'Enter a valid email or mobile number.'
    if (password.length < 8) next.password = 'Use at least 8 characters.'
    setErrors(next)
    if (Object.keys(next).length === 0)
      dispatch(registerUser({ name: name.trim(), contact: contact.trim(), password }))
        .unwrap()
        .then(() => navigate('/setup'))
  }
  return (
    <AuthLayout footnote="Takes about one minute. No company details needed.">
      <h2>Create your account</h2>
      <p className="sub">Only 3 things needed to get started.</p>
      <form onSubmit={submit} noValidate>
        <Field label="Your name" error={errors.name}>
          {(id) => (
            <input
              id={id}
              className="input"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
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
        <Field label="Password" hint="At least 8 characters." error={errors.password}>
          {(id) => (
            <PasswordInput
              id={id}
              value={password}
              onChange={setPassword}
              autoComplete="new-password"
            />
          )}
        </Field>
        <button className="btn btn-block" type="submit">
          Create account
        </button>
      </form>
      <p className="center">
        Already have an account?{' '}
        <a href="#/login" className="strong">
          Sign in
        </a>
      </p>
      <p className="hint center">Business name, logo and VAT number can be added later.</p>
    </AuthLayout>
  )
}
