import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { BanIcon, EyeIcon, LockIcon, PencilIcon, PlusIcon, UndoIcon } from '@/components/Icons'
import { BusyButton, ChipGroup, EmptyState, Field, Spinner } from '@/components/ui'
import PlatformTenantView from '@/components/PlatformTenantView'
import usePermissions from '@/hooks/usePermissions'
import { initials, uid } from '@/lib/format'
import { uniqueRoles } from '@/lib/roles'
import { fetchRoles } from '@/store/slices/roleSlice'
import { fetchAudit, fetchUsers, saveUser } from '@/store/slices/userSlice'

const blankUser = () => ({
  id: uid(), // temporary; the API assigns the real id
  name: '',
  contact: '',
  password: '',
  roleId: undefined,
  isActive: true,
  restrictedScreens: [],
  grantedScreens: [],
})

/**
 * User Management (BRS 4, BR-14, BR-20): add people and give each one a role. Which screens a role or a
 * person can open is set on Team & roles (Screen mapping). Owner only; the API enforces the same rules.
 */
function UsersPageOwn() {
  const dispatch = useDispatch()
  const { isOwner } = usePermissions()
  const roles = uniqueRoles(useSelector((s) => s.roles.items))
  const members = useSelector((s) => s.users.items)
  // editor = { mode: 'view' | 'edit' | 'new', user }
  const [editor, setEditor] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const loading = useSelector((s) => s.users.status === 'loading')

  if (!isOwner)
    return (
      <div className="card access-denied">
        <h2>Only the business owner can manage users</h2>
        <p className="hint">Ask the owner to update your access if you need a change.</p>
      </div>
    )

  const assignable = roles.filter((r) => !r.locked)
  const roleOf = (id) => roles.find((r) => r.id === id)
  const refresh = () => {
    dispatch(fetchUsers())
    dispatch(fetchRoles())
    dispatch(fetchAudit())
  }

  const open = (mode, user) => {
    const copy = { ...user, password: '' }
    setEditor({ mode, user: copy })
    setError('')
  }

  const chooseRole = (name) => {
    const role = assignable.find((r) => r.name === name)
    if (role) setEditor({ ...editor, user: { ...editor.user, roleId: role.id } })
  }

  const submit = (e) => {
    e.preventDefault()
    if (editor.mode === 'view') return
    const { user } = editor
    const isNew = editor.mode === 'new'
    if (!user.name.trim()) return setError('Enter their name.')
    if (isNew && user.contact.trim().length < 5)
      return setError('Enter their email or mobile number.')
    if (isNew && user.password.length < 8)
      return setError('Give them a password of at least 8 characters.')
    if (!isNew && user.password && user.password.length < 8)
      return setError('A new password needs at least 8 characters.')
    if (!user.roleId) return setError('Choose a role.')
    setSaving(true)
    dispatch(
      saveUser({
        item: {
          ...user,
          name: user.name.trim(),
          contact: user.contact.trim(),
          password: user.password || undefined,
        },
        message: isNew ? `${user.name.trim()} can now sign in` : 'User saved',
      }),
    )
      .unwrap()
      .then((saved) => {
        setError('')
        refresh()
        setEditor({ mode: 'view', user: { ...saved, password: '' } })
      })
      .catch(() => {}) // the API's message is shown as a toast by the ui slice
      .finally(() => setSaving(false))
  }

  const setActive = (m, isActive) =>
    dispatch(
      saveUser({
        item: { ...m, isActive },
        message: isActive ? 'Access restored' : 'Access removed',
      }),
    )
      .unwrap()
      .then(refresh)
      .catch(() => {})

  const current = editor?.user
  const isNew = editor?.mode === 'new'
  const editing = editor && editor.mode !== 'view'
  const isOwnerUser = current && roleOf(current.roleId)?.locked

  return (
    <div className="rm">
      <div className="rm-layout">
        {/* ------------------------------ People ------------------------------ */}
        <section className="card rm-card" aria-labelledby="um-title">
          <header className="rm-head">
            <div>
              <h2 id="um-title">People</h2>
              <p className="hint">
                {members.length} {members.length === 1 ? 'person' : 'people'} in this business
              </p>
            </div>
            <button className="btn rm-add" type="button" onClick={() => open('new', blankUser())}>
              <PlusIcon /> Add user
            </button>
          </header>
          {loading ? (
            <Spinner label="Loading people…" />
          ) : members.length === 0 ? (
            <EmptyState title="No people yet" text="People load here once you are signed in." />
          ) : (
            <table className="table rm-table">
              <thead>
                <tr>
                  <th>Person</th>
                  <th className="rm-people-col">Role</th>
                  <th className="rm-actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => {
                  const locked = roleOf(m.roleId)?.locked
                  return (
                    <tr key={m.id} aria-selected={current?.id === m.id}>
                      <td>
                        <div className="rm-person">
                          <span className="avatar-sm" aria-hidden="true">
                            {initials(m.name)}
                          </span>
                          <span>
                            <span className="strong">{m.name}</span>
                            <span className="hint rm-desc">{m.contact}</span>
                            <span className="hint rm-people-inline">
                              {m.role} · {m.isActive ? 'Active' : 'Deactivated'}
                            </span>
                          </span>
                        </div>
                      </td>
                      <td className="rm-people-col">
                        {locked ? (
                          <span className="rm-tag">
                            <LockIcon /> Owner
                          </span>
                        ) : (
                          <span className="strong">{m.role}</span>
                        )}
                        {roleOf(m.roleId)?.description && (
                          <span className="hint rm-desc">{roleOf(m.roleId).description}</span>
                        )}
                        {!m.isActive && (
                          <div>
                            <span className="badge badge-grey">Deactivated</span>
                          </div>
                        )}
                      </td>
                      <td className="rm-actions-col">
                        <div className="rm-actions">
                          <button
                            className="icon-btn icon-btn-view"
                            type="button"
                            title="View"
                            aria-label={`View ${m.name}`}
                            onClick={() => open('view', m)}
                          >
                            <EyeIcon />
                          </button>
                          {locked ? (
                            <>
                              <span className="icon-slot" aria-hidden="true" />
                              <span className="icon-slot" aria-hidden="true" />
                            </>
                          ) : (
                            <>
                              <button
                                className="icon-btn icon-btn-edit"
                                type="button"
                                title="Edit"
                                aria-label={`Edit ${m.name}`}
                                onClick={() => open('edit', m)}
                              >
                                <PencilIcon />
                              </button>
                              <BusyButton
                                className={`icon-btn ${m.isActive ? 'icon-btn-danger' : 'icon-btn-edit'}`}
                                type="button"
                                title={m.isActive ? 'Deactivate' : 'Reactivate'}
                                aria-label={`${m.isActive ? 'Deactivate' : 'Reactivate'} ${m.name}`}
                                onClick={() => setActive(m, !m.isActive)}
                              >
                                {m.isActive ? <BanIcon /> : <UndoIcon />}
                              </BusyButton>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </section>

        {/* ------------------- Role for one person ------------------- */}
        <form className="card rm-card" onSubmit={submit} noValidate>
          {!current ? (
            <EmptyState
              title="Pick a person"
              text="View someone to see their role, or add a new user."
            />
          ) : (
            <>
              <header className="rm-head">
                <div>
                  <h2>{isNew ? 'New user' : current.name}</h2>
                  {!editing && <p className="hint">{current.contact}</p>}
                </div>
                <span className={`rm-mode rm-mode-${isNew ? 'new' : editor.mode}`}>
                  {isNew ? 'New user' : editor.mode === 'edit' ? 'Editing' : 'Viewing'}
                </span>
              </header>

              {editing && (
                <div className="um-fields">
                  <div className="grid-2">
                    <Field label="Name">
                      {(id) => (
                        <input
                          id={id}
                          className="input"
                          value={current.name}
                          onChange={(e) =>
                            setEditor({ ...editor, user: { ...current, name: e.target.value } })
                          }
                        />
                      )}
                    </Field>
                    <Field
                      label="Email or mobile number"
                      hint={isNew ? undefined : 'The sign-in name cannot be changed.'}
                    >
                      {(id) => (
                        <input
                          id={id}
                          className="input"
                          autoComplete="off"
                          disabled={!isNew}
                          value={current.contact}
                          onChange={(e) =>
                            setEditor({ ...editor, user: { ...current, contact: e.target.value } })
                          }
                        />
                      )}
                    </Field>
                  </div>
                  <Field
                    label={isNew ? 'Starting password' : 'New password (optional)'}
                    hint={
                      isNew
                        ? 'They can sign in straight away. Share it privately.'
                        : 'Leave blank to keep their current password.'
                    }
                  >
                    {(id) => (
                      <input
                        id={id}
                        className="input"
                        type="password"
                        autoComplete="new-password"
                        value={current.password}
                        onChange={(e) =>
                          setEditor({ ...editor, user: { ...current, password: e.target.value } })
                        }
                      />
                    )}
                  </Field>
                  <ChipGroup
                    label="Role"
                    options={assignable.map((r) => r.name)}
                    value={roleOf(current.roleId)?.name}
                    onChange={chooseRole}
                  />
                </div>
              )}
              {/* The assigned role's details, for viewing and while choosing a role. */}
              {current.roleId && (
                <div className="um-role">
                  <div className="row-between">
                    <span className="strong">{roleOf(current.roleId)?.name ?? current.role}</span>
                    {!editing && (
                      <span className={`badge ${current.isActive ? 'badge-green' : 'badge-grey'}`}>
                        {current.isActive ? 'Active' : 'Deactivated'}
                      </span>
                    )}
                  </div>
                  {roleOf(current.roleId)?.description && (
                    <p className="hint">{roleOf(current.roleId).description}</p>
                  )}
                </div>
              )}

              {error && (
                <p className="error rm-note" role="alert">
                  {error}
                </p>
              )}

              {!isOwnerUser && (
                <footer className="rm-foot">
                  <div className="row">
                    {editing ? (
                      <>
                        <BusyButton className="btn" type="submit" busy={saving} busyText="Saving…">
                          {isNew ? 'Create user' : 'Save changes'}
                        </BusyButton>
                        <button
                          className="btn btn-ghost"
                          type="button"
                          onClick={() => {
                            setError('')
                            if (isNew) setEditor(null)
                            else open('view', members.find((m) => m.id === current.id) ?? current)
                          }}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button className="btn" type="button" onClick={() => open('edit', current)}>
                        <PencilIcon /> Edit user
                      </button>
                    )}
                  </div>
                </footer>
              )}
            </>
          )}
        </form>
      </div>
    </div>
  )
}

/** The platform Owner has no business of their own: they browse every business instead. */
export default function UsersPage() {
  const { isPlatformOwner } = usePermissions()
  return isPlatformOwner ? <PlatformTenantView view="users" /> : <UsersPageOwn />
}
