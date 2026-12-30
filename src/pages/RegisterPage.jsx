import { useState } from 'react'

import AuthLayout from '@/components/AuthLayout'
import PasswordInput from '@/components/PasswordInput'
import ResendActivation from '@/components/ResendActivation'
import { Field } from '@/components/ui'
import {
  confirmError,
  fieldErrors,
  isPhone,
  PASSWORD_HINT,
  rules,
  validate,
} from '@/lib/validation'
import authService from '@/services/authService'

const EMPTY = {
  name: '',
  contact: '',
  email: '',
  password: '',
  confirmPassword: '',
}

const FIELDS = ['name', 'contact', 'password']

export default function RegisterPage() {
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [failure, setFailure] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(null)

  // A mobile number cannot receive the activation link, so an email address is asked for as well.
  const needsEmail = isPhone(values.contact)

  const set = (field, value) => {
    setValues((v) => ({ ...v, [field]: value }))
    setErrors((e) => ({ ...e, [field]: undefined }))
  }

  /** Shows a problem as soon as the user leaves a field they have filled in. */
  const check = (field) => () => {
    if (values[field]) setErrors((e) => ({ ...e, [field]: rules[field](values[field]) }))
  }

  const submit = async (e) => {
    e.preventDefault()
    const form = e.currentTarget
    const showFirstError = () =>
      setTimeout(() => form.querySelector('[aria-invalid="true"]')?.focus())

    const next = validate(values, needsEmail ? [...FIELDS, 'email'] : FIELDS)
    const mismatch = confirmError(values.password, values.confirmPassword)
    if (mismatch) next.confirmPassword = mismatch
    setErrors(next)
    setFailure('')
    if (Object.keys(next).length) return showFirstError()

    setBusy(true)
    try {
      setDone(
        await authService.register({
          name: values.name.trim(),
          contact: values.contact.trim(),
          email: needsEmail ? values.email.trim() : null,
          password: values.password,
        }),
      )
    } catch (err) {
      setErrors(fieldErrors(err.errors))
      setFailure(err.message)
      showFirstError()
    } finally {
      setBusy(false)
    }
  }

  if (done)
    return (
      <AuthLayout footnote="One more step: verify your email address.">
        <div className="result">
          <span className={`result-icon ${done.emailSent ? 'ok' : 'bad'}`} aria-hidden="true">
            {done.emailSent ? '✉' : '!'}
          </span>
          <h2>{done.emailSent ? 'Check your email' : 'Almost there'}</h2>
          <output>{done.message}</output>
          <p className="strong">{done.email}</p>
          <p className="hint">
            Your account stays inactive until you open the link. It expires, so use it soon.
          </p>
        </div>
        <ResendActivation contact={done.email} startWaiting={done.emailSent} />
        <p className="center">
          <a href="#/login" className="strong">
            Go to sign in
          </a>
        </p>
      </AuthLayout>
    )

  const input = (field, label, { required, hint, ...props } = {}) => (
    <Field label={label} hint={hint} error={errors[field]} required={required}>
      {(id, a11y) => (
        <input
          id={id}
          className="input"
          value={values[field]}
          onChange={(e) => set(field, e.target.value)}
          onBlur={check(field)}
          aria-required={required || undefined}
          {...a11y}
          {...props}
        />
      )}
    </Field>
  )

  return (
    <AuthLayout footnote="Your business details can be added later in Settings.">
      <h2>Create your account</h2>
      <form onSubmit={submit} noValidate>
        {failure && (
          <p className="notice notice-error" role="alert">
            {failure}
          </p>
        )}

        {input('name', 'Full name', {
          required: true,
          autoComplete: 'name',
          placeholder: 'e.g. Thandi Mokoena',
        })}
        {input('contact', 'Email address or mobile number', {
          required: true,
          autoComplete: 'username',
          placeholder: 'you@example.com or 082 123 4567',
        })}
        {needsEmail &&
          input('email', 'Email address for activation', {
            required: true,
            type: 'email',
            autoComplete: 'email',
            hint: 'We email your activation link here. You can sign in with either.',
          })}
        <Field label="Password" required hint={PASSWORD_HINT} error={errors.password}>
          {(id, a11y) => (
            <PasswordInput
              id={id}
              value={values.password}
              onChange={(v) => set('password', v)}
              onBlur={check('password')}
              autoComplete="new-password"
              aria-required
              {...a11y}
            />
          )}
        </Field>
        <Field label="Confirm password" required error={errors.confirmPassword}>
          {(id, a11y) => (
            <PasswordInput
              id={id}
              value={values.confirmPassword}
              onChange={(v) => set('confirmPassword', v)}
              onBlur={() =>
                values.confirmPassword &&
                setErrors((e) => ({
                  ...e,
                  confirmPassword: confirmError(values.password, values.confirmPassword),
                }))
              }
              autoComplete="new-password"
              aria-required
              {...a11y}
            />
          )}
        </Field>

        <button className="btn btn-block" type="submit" disabled={busy}>
          {busy ? 'Creating your account…' : 'Create account'}
        </button>
      </form>
      <p className="center">
        Already have an account?{' '}
        <a href="#/login" className="strong">
          Sign in
        </a>
      </p>
    </AuthLayout>
  )
}
