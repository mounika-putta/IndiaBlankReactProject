import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { ChipGroup, Field } from '@/components/ui'
import usePermissions from '@/hooks/usePermissions'
import { uid } from '@/lib/format'
import { SECTIONS } from '@/lib/sections'
import { removeRole, saveRole } from '@/store/slices/roleSlice'
import { fetchAudit, fetchUsers, saveUser } from '@/store/slices/userSlice'

const ACTIONS = ['view', 'add', 'edit', 'delete']
const emptyPerms = () =>
  Object.fromEntries(
    SECTIONS.map(([k]) => [k, { view: false, add: false, edit: false, delete: false }]),
  )

const emptyMember = () => ({
  id: uid(),
  name: '',
  contact: '',
  password: '',
  roleId: undefined,
  isActive: true,
})

/** Roles (View / Add / Edit / Delete per section, BRS 17.10), team members and recent activity. */
export default function TeamPage() {
  const dispatch = useDispatch()
  const { can } = usePermissions()
  const roles = useSelector((s) => s.roles.items)
  const members = useSelector((s) => s.users.items)
  const audit = useSelector((s) => s.users.audit)
  const [selectedId, setSelectedId] = useState(null)
  const [draft, setDraft] = useState(null) // role being edited
  const [nameError, setNameError] = useState('')
  const [member, setMember] = useState(null) // person being invited
  const [memberError, setMemberError] = useState('')

  useEffect(() => {
    dispatch(fetchAudit())
  }, [dispatch])

  const selected = draft ?? roles.find((r) => r.id === selectedId) ?? roles[0]
  if (!selected)
    return (
      <div className="card">
        <p className="hint">Loading roles…</p>
      </div>
    )
  const locked = selected.locked || !can('team', 'edit')
  const isNewRole = typeof selected.id !== 'number'

  const toggle = (section, action) => {
    const base = draft ?? selected
    const cur = base.permissions[section] ?? { view: false, add: false, edit: false, delete: false }
    const value = !cur[action]
    // Ticking add/edit/delete implies the user can view that section.
    const next = {
      ...cur,
      [action]: value,
      ...(value && action !== 'view' ? { view: true } : {}),
      ...(!value && action === 'view' ? { add: false, edit: false, delete: false } : {}),
    }
    setDraft({ ...base, permissions: { ...base.permissions, [section]: next } })
  }

  const startNew = () => {
    setDraft({
      id: uid(),
      name: '',
      description: 'Custom role',
      people: 0,
      permissions: emptyPerms(),
    })
    setNameError('')
  }

  const submit = () => {
    if (!selected.name.trim()) return setNameError('Give the role a name.')
    dispatch(saveRole({ item: { ...selected, name: selected.name.trim() }, message: 'Role saved' }))
      .unwrap()
      .then((saved) => {
        dispatch(fetchAudit())
        setSelectedId(saved.id)
        setDraft(null)
        setNameError('')
      })
      .catch(() => {}) // the error toast is shown by the ui slice
  }

  const deleteRole = () => {
    if (!window.confirm(`Delete the ${selected.name} role?`)) return
    dispatch(removeRole({ id: selected.id, message: 'Role deleted' }))
      .unwrap()
      .then(() => {
        setSelectedId(null)
        setDraft(null)
      })
      .catch(() => {})
  }

  const invite = (e) => {
    e.preventDefault()
    if (!member.name.trim()) return setMemberError('Enter their name.')
    if (!member.contact.trim()) return setMemberError('Enter their email or mobile number.')
    if (member.password.length < 8)
      return setMemberError('Give them a password of at least 8 characters.')
    if (!member.roleId) return setMemberError('Choose a role.')
    dispatch(saveUser({ item: member, message: `${member.name.trim()} can now sign in` }))
      .unwrap()
      .then(() => {
        setMember(null)
        setMemberError('')
        dispatch(fetchUsers())
        dispatch(fetchAudit())
      })
      .catch(() => {})
  }

  const assignable = roles.filter((r) => !r.locked)

  return (
    <div className="stack">
      <div className="two-col" style={{ gridTemplateColumns: '260px minmax(0, 1fr)' }}>
        <div className="card">
          <h2>Roles</h2>
          {roles.map((r) => (
            <button
              key={r.id}
              className="role-item"
              aria-pressed={!draft && (selectedId ?? roles[0]?.id) === r.id}
              onClick={() => {
                setDraft(null)
                setSelectedId(r.id)
              }}
            >
              <strong>{r.name}</strong>
              <div className="hint">
                {r.people} {r.people === 1 ? 'person' : 'people'}
              </div>
            </button>
          ))}
          {can('team', 'add') && (
            <button className="btn btn-link" onClick={startNew}>
              + New custom role
            </button>
          )}
        </div>

        <div className="card">
          {(draft && isNewRole) || !locked ? (
            <Field label="Role name" error={nameError}>
              {(id) => (
                <input
                  id={id}
                  className="input"
                  value={selected.name}
                  onChange={(e) => setDraft({ ...selected, name: e.target.value })}
                />
              )}
            </Field>
          ) : (
            <>
              <h2 style={{ marginBottom: 2 }}>{selected.name}</h2>
              <p className="hint" style={{ marginBottom: 12 }}>
                {selected.description}
              </p>
            </>
          )}
          <fieldset
            className="perm-grid"
            style={{ border: 0, padding: 0, margin: 0 }}
            aria-label={`${selected.name || 'New role'} permissions`}
          >
            <span />
            {ACTIONS.map((a) => (
              <span key={a} className="head">
                {a[0].toUpperCase() + a.slice(1)}
              </span>
            ))}
            {SECTIONS.map(([key, label]) => (
              <div key={key} style={{ display: 'contents' }}>
                <span>{label}</span>
                {ACTIONS.map((a) => (
                  <label key={a} className="cell">
                    <input
                      type="checkbox"
                      disabled={locked}
                      checked={Boolean(selected.permissions[key]?.[a])}
                      onChange={() => toggle(key, a)}
                      aria-label={`${label} – ${a}`}
                    />
                  </label>
                ))}
              </div>
            ))}
          </fieldset>
          {selected.locked ? (
            <p className="hint" style={{ marginTop: 12 }}>
              The Owner role always has full control and cannot be changed.
            </p>
          ) : (
            can('team', 'edit') && (
              <div className="row" style={{ marginTop: 16 }}>
                <button className="btn" onClick={submit}>
                  Save role
                </button>
                <button
                  className="btn btn-link"
                  onClick={() => {
                    setDraft(null)
                    setNameError('')
                  }}
                >
                  Cancel
                </button>
                {!isNewRole && can('team', 'delete') && (
                  <button
                    className="btn btn-link"
                    style={{ color: 'var(--red)' }}
                    onClick={deleteRole}
                  >
                    Delete role
                  </button>
                )}
              </div>
            )
          )}
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <div className="row-between" style={{ marginBottom: 8 }}>
            <h2 style={{ margin: 0 }}>Team members</h2>
            {can('team', 'add') && (
              <button
                className="btn btn-soft"
                onClick={() => {
                  setMember(emptyMember())
                  setMemberError('')
                }}
              >
                + Invite person
              </button>
            )}
          </div>
          <table className="table responsive">
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Status</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id}>
                  <td>
                    <div className="strong">{m.name}</div>
                    <div className="hint">{m.contact}</div>
                  </td>
                  <td>
                    {can('team', 'edit') && m.role !== 'Owner' ? (
                      <select
                        className="input"
                        aria-label={`Role for ${m.name}`}
                        value={m.roleId}
                        onChange={(e) =>
                          dispatch(
                            saveUser({
                              item: { ...m, roleId: Number(e.target.value) },
                              message: 'Role changed',
                            }),
                          )
                            .unwrap()
                            .then(() => dispatch(fetchUsers()))
                            .catch(() => {})
                        }
                      >
                        {assignable.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      m.role
                    )}
                  </td>
                  <td>
                    <span className={`badge ${m.isActive ? 'badge-green' : 'badge-grey'}`}>
                      {m.isActive ? 'Active' : 'Deactivated'}
                    </span>
                  </td>
                  <td className="num">
                    {can('team', 'edit') && m.role !== 'Owner' && (
                      <button
                        className="btn btn-link"
                        onClick={() =>
                          dispatch(
                            saveUser({
                              item: { ...m, isActive: !m.isActive },
                              message: m.isActive ? 'Access removed' : 'Access restored',
                            }),
                          )
                            .unwrap()
                            .then(() => dispatch(fetchUsers()))
                            .catch(() => {})
                        }
                      >
                        {m.isActive ? 'Deactivate' : 'Reactivate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <aside className="stack">
          {member && (
            <form className="card" onSubmit={invite} noValidate>
              <h2>Invite a team member</h2>
              <Field label="Name">
                {(id) => (
                  <input
                    id={id}
                    className="input"
                    value={member.name}
                    onChange={(e) => setMember({ ...member, name: e.target.value })}
                  />
                )}
              </Field>
              <Field label="Email or mobile number">
                {(id) => (
                  <input
                    id={id}
                    className="input"
                    autoComplete="off"
                    value={member.contact}
                    onChange={(e) => setMember({ ...member, contact: e.target.value })}
                  />
                )}
              </Field>
              <Field
                label="Starting password"
                hint="They can sign in straight away. Share it privately."
              >
                {(id) => (
                  <input
                    id={id}
                    className="input"
                    type="password"
                    autoComplete="new-password"
                    value={member.password}
                    onChange={(e) => setMember({ ...member, password: e.target.value })}
                  />
                )}
              </Field>
              <ChipGroup
                label="Role"
                options={assignable.map((r) => r.name)}
                value={assignable.find((r) => r.id === member.roleId)?.name}
                onChange={(name) =>
                  setMember({ ...member, roleId: assignable.find((r) => r.name === name)?.id })
                }
              />
              {memberError && (
                <p className="error" role="alert" style={{ marginBottom: 12 }}>
                  {memberError}
                </p>
              )}
              <div className="row">
                <button className="btn" type="submit">
                  Add person
                </button>
                <button className="btn btn-link" type="button" onClick={() => setMember(null)}>
                  Cancel
                </button>
              </div>
            </form>
          )}
          <div className="card">
            <h2>Recent activity</h2>
            {audit.length === 0 ? (
              <p className="hint">
                Important changes (roles, sales, money entries) will be listed here.
              </p>
            ) : (
              audit.slice(0, 8).map((a) => (
                <p key={a.id} className="hint" style={{ margin: '0 0 6px' }}>
                  <strong>{a.userName || 'System'}</strong> – {a.action} {a.entity.toLowerCase()}
                  {a.details ? ` (${a.details})` : ''}
                </p>
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
