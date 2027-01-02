import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { BusyButton, Field } from '@/components/ui'
import { fieldErrors, isEmail, rules } from '@/lib/validation'
import authService from '@/services/authService'
import { refreshSession } from '@/store/slices/authSlice'
import { showToast } from '@/store/slices/uiSlice'

/** The signed-in person's own registration details: view them and change the name. */
export default function MyAccount() {
  const dispatch = useDispatch()
  const user = useSelector((s) => s.auth.user)
  const [name, setName] = useState(user.name)
  const [errors, setErrors] = useState({})

  const [saving, setSaving] = useState(false)

  const run = async (action, message) => {
    setSaving(true)
    try {
      await action()
      setErrors({})
      dispatch(showToast(message))
    } catch (err) {
      setErrors(err.errors ? fieldErrors(err.errors) : { form: err.message })
    } finally {
      setSaving(false)
    }
  }

  const saveName = (e) => {
    e.preventDefault()
    const problem = rules.name(name)
    if (problem) return setErrors({ name: problem })
    run(async () => {
      await authService.updateProfile({ name: name.trim() })
      await dispatch(refreshSession())
    }, 'Your name was saved')
  }

  const mobile = isEmail(user.contact) ? null : user.contact

  return (
    <div className="card">
      <h2>My account</h2>
      {errors.form && (
        <p className="notice notice-error" role="alert">
          {errors.form}
        </p>
      )}
      <dl className="details">
        {(user.email || !mobile) && (
          <>
            <dt>Email address</dt>
            <dd>{user.email || user.contact}</dd>
          </>
        )}
        {mobile && (
          <>
            <dt>Mobile number</dt>
            <dd>{mobile}</dd>
          </>
        )}
      </dl>
      <form onSubmit={saveName} noValidate>
        <Field label="Full name" error={errors.name}>
          {(id) => (
            <input
              id={id}
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Field>
        <BusyButton className="btn" type="submit" busy={saving} busyText="Saving…">
          Save name
        </BusyButton>
      </form>
    </div>
  )
}
