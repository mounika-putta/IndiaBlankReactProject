import { useState } from 'react'

import AuthLayout from '@/components/AuthLayout'
import LogoInput from '@/components/LogoInput'
import PasswordInput from '@/components/PasswordInput'
import ResendActivation from '@/components/ResendActivation'
import { ChipGroup, Field } from '@/components/ui'
import {
  BUSINESS_TYPES,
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
  businessName: '',
  businessType: '',
  address: '',
  regNumber: '',
  vat: '',
  logo: '',
}

const FIELDS = ['name', 'contact', 'password']
const BUSINESS_FIELDS = ['businessName', 'address', 'regNumber', 'vat']

/** The platform Owner's form sits inside the app shell; everyone else gets the signed-out layout. */
function Card({ children }) {
  return <section className="card">{children}</section>
}

/**
 * Self-service sign-up. With `byOwner`, the platform Owner registers a tenant and their business instead,
 * so the business name is required.
 */
export default function RegisterPage({ byOwner = false }) {
  const Layout = byOwner ? Card : AuthLayout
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
    // Business details are optional here: without a business name they are left out (the browser may have
    // autofilled some), and are asked for after the first sign-in.
    const withBusiness = byOwner || Boolean(values.businessName.trim())
    if (withBusiness) {
      Object.assign(next, validate(values, BUSINESS_FIELDS))
      if (errors.logo) next.logo = errors.logo
      if (!values.businessName.trim()) next.businessName = 'Enter the business name.'
    }
    setErrors(next)
    setFailure('')
    if (Object.keys(next).length) return showFirstError()

    setBusy(true)
    const business = withBusiness ? values : EMPTY
    try {
      setDone(
        await authService.register({
          name: values.name.trim(),
          contact: values.contact.trim(),
          email: needsEmail ? values.email.trim() : null,
          password: values.password,
          businessName: business.businessName.trim(),
          businessType: business.businessType,
          businessAddress: business.address.trim(),
          registrationNumber: business.regNumber.trim(),
          vatNumber: business.vat.trim(),
          logo: business.logo || null,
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
      <Layout {...(!byOwner && { footnote: 'One more step: verify your email address.' })}>
        <div className="result">
          <span className={`result-icon ${done.emailSent ? 'ok' : 'bad'}`} aria-hidden="true">
            {done.emailSent ? '✉' : '!'}
          </span>
          <h2>
            {byOwner ? 'Tenant registered' : done.emailSent ? 'Check your email' : 'Almost there'}
          </h2>
          <output>{done.message}</output>
          <p className="strong">{done.email}</p>
          <p className="hint">
            {byOwner
              ? 'The account stays inactive until the tenant opens the emailed link. It expires, so it should be used soon.'
              : 'Your account stays inactive until you open the link. It expires, so use it soon.'}
          </p>
        </div>
        <ResendActivation contact={done.email} startWaiting={done.emailSent} />
        <p className="center">
          {byOwner ? (
            <button
              className="btn btn-link"
              type="button"
              onClick={() => {
                setValues(EMPTY)
                setDone(null)
              }}
            >
              Register another tenant
            </button>
          ) : (
            <a href="/login" className="strong">
              Go to sign in
            </a>
          )}
        </p>
      </Layout>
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
    <Layout
      {...(!byOwner && {
        wide: true,
        footnote:
          'Business details are optional now. Without a business name, we ask for them after you sign in.',
      })}
    >
      <h2>{byOwner ? 'Register a tenant' : 'Create your account'}</h2>
      <form onSubmit={submit} noValidate>
        {failure && (
          <p className="notice notice-error" role="alert">
            {failure}
          </p>
        )}

        <div className="register-columns">
          <section>
            <h3 className="form-section">{byOwner ? 'Tenant account' : 'Your account'}</h3>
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
          </section>
          <section>
            <h3 className="form-section">
              {byOwner ? (
                'Business details'
              ) : (
                <>
                  Your business <span className="optional">Optional</span>
                </>
              )}
            </h3>
            {input('businessName', 'Business name', {
              required: byOwner,
              autoComplete: 'organization',
            })}
            <div className="field">
              <ChipGroup
                label="Business type"
                options={BUSINESS_TYPES}
                value={values.businessType}
                // tapping the chosen type again clears it
                onChange={(t) => set('businessType', t === values.businessType ? '' : t)}
              />
              {errors.businessType && <p className="error">{errors.businessType}</p>}
            </div>
            {input('address', 'Business address', { autoComplete: 'street-address' })}
            {input('regNumber', 'Company registration number', { placeholder: '2024/123456/07' })}
            {input('vat', 'VAT number', { placeholder: '4123456789' })}
            <LogoInput
              value={values.logo}
              error={errors.logo}
              onChange={(v) => set('logo', v)}
              onError={(m) => setErrors((e) => ({ ...e, logo: m }))}
            />
          </section>
        </div>

        <button className="btn btn-block" type="submit" disabled={busy}>
          {busy ? 'Creating the account…' : byOwner ? 'Register tenant' : 'Create account'}
        </button>
      </form>
      {!byOwner && (
        <p className="center">
          Already have an account?{' '}
          <a href="/login" className="strong">
            Sign in
          </a>
        </p>
      )}
    </Layout>
  )
}
