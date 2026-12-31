import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { CloseIcon, SaveIcon } from '@/components/Icons'
import { BusyButton, Spinner } from '@/components/ui'
import { uniqueRoles } from '@/lib/roles'
import { NONE, roleScreens, screensFor, toAccess } from '@/lib/screens'
import { SECTIONS } from '@/lib/sections'
import { fetchRoles, saveRole } from '@/store/slices/roleSlice'
import { fetchAudit, fetchUsers, saveUser } from '@/store/slices/userSlice'

/**
 * Screen mapping. Pick a role (or a person) from the dropdown, then tick the screens they can open.
 * One checkbox per screen; the role's finer permissions (add / edit / delete) are kept as they are,
 * and are changed on Role Management. Roles, people and screens all come from the API. Owner only.
 */
export default function AccessManagement() {
  const [mode, setMode] = useState('role') // 'role' | 'user'
  const dispatch = useDispatch()
  const roles = uniqueRoles(useSelector((s) => s.roles.items))
  const members = useSelector((s) => s.users.items)
  const [saving, setSaving] = useState(false)
  const listsLoading = useSelector((s) => s.roles.status === 'loading' || s.users.status === 'loading')
  const [pickedId, setPickedId] = useState('')
  const [checked, setChecked] = useState([])

  const roleOf = (id) => roles.find((r) => r.id === id)
  const picked =
    mode === 'role'
      ? roles.find((r) => r.id === Number(pickedId))
      : members.find((m) => m.id === Number(pickedId))
  const pickedRole = mode === 'role' ? picked : roleOf(picked?.roleId)
  const savedScreens = () => (mode === 'role' ? roleScreens(picked) : screensFor(picked, pickedRole))
  const pickedKey = `${mode}:${picked?.id}:${(picked?.permissions && JSON.stringify(picked.permissions)) ?? ''}${(picked?.restrictedScreens ?? []).join()}|${(picked?.grantedScreens ?? []).join()}`

  // Load the saved mapping whenever the selection (or what is saved for it) changes.
  useEffect(() => {
    setChecked(picked ? savedScreens() : [])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickedKey])

  const switchMode = (m) => {
    setMode(m)
    setPickedId('')
  }
  const toggle = (key) =>
    setChecked((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]))

  // Reload the lists after a save; the table shows a loader until they are back.
  const done = () => Promise.all([dispatch(fetchUsers()), dispatch(fetchRoles()), dispatch(fetchAudit())])

  const save = () => {
    let action
    if (mode === 'role') {
      const permissions = Object.fromEntries(
        SECTIONS.map(([k]) => {
          const cur = picked.permissions?.[k] ?? NONE
          if (!checked.includes(k)) return [k, { ...NONE }]
          // Keep what the role already had; a newly opened screen starts with view, add and edit.
          return [k, cur.view ? cur : { view: true, add: true, edit: true, delete: false }]
        }),
      )
      action = saveRole({ item: { ...picked, permissions }, message: `Screen mapping saved for ${picked.name}` })
    } else {
      const before = new Set(screensFor(picked, pickedRole))
      // Personal permissions on a screen whose tick changed no longer apply; the rest are kept.
      const permissionOverrides = Object.fromEntries(
        Object.entries(picked.permissionOverrides ?? {}).filter(([k]) => before.has(k) === checked.includes(k)),
      )
      action = saveUser({
        item: { ...picked, ...toAccess(pickedRole, checked), permissionOverrides },
        message: `Screen mapping saved for ${picked.name}`,
      })
    }
    setSaving(true)
    dispatch(action)
      .unwrap()
      .then(done)
      .catch(() => {})
      .finally(() => setSaving(false))
  }

  const options =
    mode === 'role'
      ? roles.filter((r) => !r.locked).map((r) => ({ id: r.id, text: r.name }))
      : members.filter((m) => !roleOf(m.roleId)?.locked).map((m) => ({ id: m.id, text: `${m.name} – ${m.role}` }))

  return (
    <div className="card">
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h2 style={{ margin: 0 }}>Screen mapping</h2>
        </div>
        <div className="row" role="group" aria-label="Map access for">
          <button
            type="button"
            className={`btn ${mode === 'role' ? '' : 'btn-soft'}`}
            aria-pressed={mode === 'role'}
            onClick={() => switchMode('role')}
          >
            Roles
          </button>
          <button
            type="button"
            className={`btn ${mode === 'user' ? '' : 'btn-soft'}`}
            aria-pressed={mode === 'user'}
            onClick={() => switchMode('user')}
          >
            Users
          </button>
        </div>
      </div>

      <div className="sm-picker">
        <label className="strong" htmlFor="access-picker">
          {mode === 'role' ? 'Select Role' : 'Select User'}
        </label>
        <select id="access-picker" className="input sm-select" value={pickedId} onChange={(e) => setPickedId(e.target.value)}>
          <option value="">{mode === 'role' ? 'Choose a role…' : 'Choose a user…'}</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.text}
            </option>
          ))}
        </select>
      </div>

      <p className="hint sm-hint">
        {mode === 'role'
          ? 'Select a role and choose the screens you want to grant access to.'
          : 'Select a user and choose the screens you want to grant access to.'}
      </p>

      {picked && listsLoading && <Spinner label="Loading…" />}
      {picked && !listsLoading && (
        <div>
          <div className="sm-table-wrap">
            <table className="sm-table" aria-label={`${picked.name} screens`}>
              <thead>
                <tr>
                  <th scope="col">Screen name</th>
                  <th scope="col" className="sm-center">
                    Assign access
                  </th>
                </tr>
              </thead>
              <tbody>
                {SECTIONS.map(([key, name]) => (
                  <tr key={key}>
                    <th scope="row">{name}</th>
                    <td className="sm-center">
                      <label className="sm-check">
                        <input
                          type="checkbox"
                          checked={checked.includes(key)}
                          onChange={() => toggle(key)}
                          aria-label={`${name} access`}
                        />
                      </label>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row sm-actions">
            <BusyButton className="btn sm-save" type="button" busy={saving} busyText="Saving…" onClick={save}>
              <SaveIcon /> Save Changes
            </BusyButton>
            <button className="btn btn-ghost" type="button" disabled={saving} onClick={() => setChecked(savedScreens())}>
              <CloseIcon /> Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
