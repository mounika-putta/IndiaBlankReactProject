import { useState } from 'react'
import { useDispatch } from 'react-redux'

import AuthLayout from '@/components/AuthLayout'
import { BusyButton, ChipGroup, Field } from '@/components/ui'
import { navigate } from '@/lib/router'
import { BUSINESS_TYPES, validate } from '@/lib/validation'
import { createBusiness, logoutUser } from '@/store/slices/authSlice'

/** Shown after the first sign-in, until the business exists. Only the business name is required. */
export default function BusinessPage() {
  const dispatch = useDispatch()
  const [biz, setBiz] = useState({ name: '', type: '', address: '', regNumber: '', vat: '' })
  const [errors, setErrors] = useState({})
  const [failure, setFailure] = useState('')
  const [busy, setBusy] = useState(false)
  const patch = (p) => setBiz((b) => ({ ...b, ...p }))

  const submit = (e) => {
    e.preventDefault()
    const filled = ['address', 'regNumber', 'vat'].filter((k) => biz[k].trim())
    const next = validate({ ...biz, businessName: biz.name }, ['businessName', ...filled])
    if (!biz.name.trim()) next.businessName = 'Enter your business name.'
    setErrors(next)
    setFailure('')
    if (Object.keys(next).length) return
    setBusy(true)
    dispatch(createBusiness(biz))
      .unwrap()
      .then(() => navigate('/setup'))
      .catch((err) => {
        setFailure(err.message)
        setBusy(false)
      })
  }

  const text = (key, label, error, hint) => (
    <Field label={label} error={error} hint={hint}>
      {(id) => (
        <input
          id={id}
          className="input"
          value={biz[key]}
          onChange={(e) => patch({ [key]: e.target.value })}
        />
      )}
    </Field>
  )

  return (
    <AuthLayout footnote="You can change these details later in Settings.">
      <form onSubmit={submit} noValidate>
        <h2>Tell us about your business</h2>
        {text('name', 'Business name', errors.businessName)}
        <ChipGroup
          label="Business type (optional)"
          options={BUSINESS_TYPES}
          value={biz.type || undefined}
          onChange={(type) => patch({ type })}
        />
        {text('address', 'Business address (optional)', errors.address)}
        {text('regNumber', 'Company registration number (optional)', errors.regNumber)}
        {text('vat', 'VAT number (optional)', errors.vat, 'Only if you are VAT registered.')}
        {failure && (
          <p className="error" role="alert">
            {failure}
          </p>
        )}
        <BusyButton type="submit" className="btn btn-block" busy={busy} busyText="Saving…">
          Save and continue
        </BusyButton>
        <button
          className="btn btn-link btn-block"
          type="button"
          onClick={() => dispatch(logoutUser()).then(() => navigate('/login', { replace: true }))}
        >
          Sign out
        </button>
      </form>
    </AuthLayout>
  )
}
