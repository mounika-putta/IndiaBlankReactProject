import { useState } from 'react'
import { useDispatch } from 'react-redux'

import PasswordInput from '@/components/PasswordInput'
import { BusyButton, Field } from '@/components/ui'
import { confirmError, fieldErrors, PASSWORD_HINT, rules } from '@/lib/validation'
import authService from '@/services/authService'
import { showToast } from '@/store/slices/uiSlice'

// Keys match the API's field names, so its validation errors land under the right input.
const EMPTY = { currentPassword: '', newPassword: '', confirmPassword: '' }

export default function ChangePassword() {
  const dispatch = useDispatch()
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined, form: undefined }))
    setDone(false)
  }

  const submit = async (e) => {
    e.preventDefault()
    const problems = {}
    if (!form.currentPassword) problems.currentPassword = 'Enter your current password.'
    const weak = rules.password(form.newPassword)
    if (weak) problems.newPassword = weak
    else if (form.newPassword === form.currentPassword)
      problems.newPassword = 'Choose a password that is different from your current one.'
    const mismatch = confirmError(form.newPassword, form.confirmPassword)
    if (mismatch) problems.confirmPassword = mismatch
    setErrors(problems)
    setDone(false)
    if (Object.keys(problems).length) return

    setBusy(true)
    try {
      await authService.changePassword(form)
      setForm(EMPTY)
      setDone(true)
      dispatch(showToast('Your password was changed'))
    } catch (err) {
      setErrors(err.errors ? fieldErrors(err.errors) : { form: err.message })
    } finally {
      setBusy(false)
    }
  }

  const field = (key, label, autoComplete, hint) => (
    <Field label={label} hint={hint} error={errors[key]} required>
      {(id) => (
        <PasswordInput id={id} value={form[key]} onChange={set(key)} autoComplete={autoComplete} />
      )}
    </Field>
  )

  return (
    <div className="card">
      <h2>Change password</h2>
      {errors.form && (
        <p className="notice notice-error" role="alert">
          {errors.form}
        </p>
      )}
      {done && (
        <output className="notice notice-success" style={{ marginBottom: 16 }}>
          Your password was changed. Use the new password the next time you sign in.
        </output>
      )}
      <form onSubmit={submit} noValidate>
        {field('currentPassword', 'Current password', 'current-password')}
        <div className="grid-2">
          {field('newPassword', 'New password', 'new-password', PASSWORD_HINT)}
          {field('confirmPassword', 'Confirm new password', 'new-password')}
        </div>
        <BusyButton className="btn" type="submit" busy={busy} busyText="Saving…">
          Change password
        </BusyButton>
      </form>
    </div>
  )
}
