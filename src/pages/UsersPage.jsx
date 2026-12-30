import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { BanIcon, EyeIcon, LockIcon, PencilIcon, PlusIcon, UndoIcon } from '@/components/Icons'
import { ChipGroup, EmptyState, Field } from '@/components/ui'
import usePermissions from '@/hooks/usePermissions'
import { initials, uid } from '@/lib/format'
import { uniqueRoles } from '@/lib/roles'
import { SECTIONS } from '@/lib/sections'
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
})

/** What a role lets someone do on one screen, e.g. "View, Add, Edit". */
const abilities = (perm) =>
  ['view', 'add', 'edit', 'delete']
    .filter((a) => perm?.[a])
    .map((a) => a[0].toUpperCase() + a.slice(1))
    .join(', ')

/**
 * User Management (BRS 4, BR-14, BR-20): add people, give each one a role and choose which of the role's
 * screens they can open. The role is the ceiling: a screen can be switched off for one person, never added
 * beyond their role. Owner only; the API enforces the same rules.
 */
export default function UsersPage() {
  const dispatch = useDispatch()
  const { isOwner } = usePermissions()
  const roles = uniqueRoles(useSelector((s) => s.roles.items))
  const members = useSelector((s) => s.users.items)
  // editor = { mode: 'view' | 'edit' | 'new', user, screens } where screens = sections switched on
  const [editor, setEditor] = useState(null)
  const [error, setError] = useState('')

  if (!isOwner)
    return (
      <div className="card access-denied">
        <h2>Only the business owner can manage users</h2>
        <p className="hint">Ask the owner to update your access if you need a change.</p>
      </div>
    )

  const assignable = roles.filter((r) => !r.locked)
  const roleOf = (id) => roles.find((r) => r.id === id)
  /** Screens a role can open at all. */
  const roleScreens = (roleId) =>
    SECTIONS.map(([k]) => k).filter((k) => roleOf(roleId)?.permissions?.[k]?.view)
  const screensFor = (u) => {
    if (roleOf(u.roleId)?.locked) return roleScreens(u.roleId)
    const off = new Set(u.restrictedScreens ?? [])
    return roleScreens(u.roleId).filter((k) => !off.has(k))
  }

  const refresh = () => {
    dispatch(fetchUsers())
    dispatch(fetchRoles())
    dispatch(fetchAudit())
  }

  const open = (mode, user) => {
    const copy = { ...user, password: '' }
    setEditor({ mode, user: copy, screens: screensFor(copy) })
    setError('')
  }

  const chooseRole = (name) => {
    const role = assignable.find((r) => r.name === name)
    if (!role) return
    // A new role starts with every screen that role has.
    setEditor({ ...editor, user: { ...editor.user, roleId: role.id }, screens: roleScreens(role.id) })
  }

  const toggleScreen = (key) =>
    setEditor({
      ...editor,
      screens: editor.screens.includes(key)
        ? editor.screens.filter((k) => k !== key)
        : [...editor.screens, key],
    })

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
    if (editor.screens.length === 0)
      return setError('Leave at least one screen switched on, or deactivate the person instead.')
    // Only screens the role already allows can be switched off for this person.
    const restrictedScreens = roleScreens(user.roleId).filter((k) => !editor.screens.includes(k))
    dispatch(
      saveUser({
        item: {
          ...user,
          name: user.name.trim(),
          contact: user.contact.trim(),
          password: user.password || undefined,
          restrictedScreens,
        },
        message: isNew ? `${user.name.trim()} can now sign in` : 'User saved',
      }),
    )
      .unwrap()
      .then((saved) => {
        setError('')
        refresh()
        setEditor({ mode: 'view', user: { ...saved, password: '' }, screens: screensFor(saved) })
      })
      .catch(() => {}) // the API's message is shown as a toast by the ui slice
  }

  const setActive = (m, isActive) =>
    dispatch(
      saveUser({ item: { ...m, isActive }, message: isActive ? 'Access restored' : 'Access removed' }),
    )
      .unwrap()
      .then(refresh)
      .catch(() => {})

  const current = editor?.user
  const isNew = editor?.mode === 'new'
  const editing = editor && editor.mode !== 'view'
  const isOwnerUser = current && roleOf(current.roleId)?.locked
  const allowed = current ? roleScreens(current.roleId) : []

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
          {members.length === 0 ? (
            <EmptyState title="No people yet" text="People load here once you are signed in." />
          ) : (
            <table className="table rm-table">
              <thead>
                <tr>
                  <th>Person</th>
                  <th className="rm-people-col">Role</th>
                  <th className="rm-people-col">Screens</th>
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
                      <td className="rm-people-col">
                        <span className="rm-count">
                          {screensFor(m).length} of {SECTIONS.length}
                        </span>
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
                              <button
                                className={`icon-btn ${m.isActive ? 'icon-btn-danger' : 'icon-btn-edit'}`}
                                type="button"
                                title={m.isActive ? 'Deactivate' : 'Reactivate'}
                                aria-label={`${m.isActive ? 'Deactivate' : 'Reactivate'} ${m.name}`}
                                onClick={() => setActive(m, !m.isActive)}
                              >
                                {m.isActive ? <BanIcon /> : <UndoIcon />}
                              </button>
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

        {/* ------------------- Role and screens for one person ------------------- */}
        <form className="card rm-card" onSubmit={submit} noValidate>
          {!current ? (
            <EmptyState
              title="Pick a person"
              text="View someone to see their role and screens, or add a new user."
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
                  <p className="hint">
                    Role can open {allowed.length} of {SECTIONS.length} screens.
                  </p>
                </div>
              )}

              <div className="um-screens-head">
                <h3>Screens this person can open</h3>
                <p className="hint">
                  {isOwnerUser
                    ? 'The Owner can open every screen.'
                    : 'Screens come from the role. Untick a screen to switch it off for this person only.'}
                </p>
              </div>
              {!current.roleId ? (
                <p className="hint rm-note">Choose a role to see its screens.</p>
              ) : (
                <div className="rm-matrix-wrap">
                  <table className="rm-matrix um-screens" aria-label="Screens">
                    <thead>
                      <tr>
                        <th scope="col">Screen</th>
                        <th scope="col">What the role allows</th>
                        <th scope="col">Access</th>
                      </tr>
                    </thead>
                    <tbody>
                      {SECTIONS.map(([key, label]) => {
                        const inRole = allowed.includes(key)
                        return (
                          <tr key={key}>
                            <th scope="row">{label}</th>
                            <td className="um-abilities">
                              {inRole ? (
                                abilities(roleOf(current.roleId)?.permissions?.[key])
                              ) : (
                                <span className="hint">Not in this role</span>
                              )}
                            </td>
                            <td>
                              <label className="rm-check">
                                <input
                                  type="checkbox"
                                  disabled={!editing || !inRole || isOwnerUser}
                                  checked={inRole && editor.screens.includes(key)}
                                  onChange={() => toggleScreen(key)}
                                  aria-label={`${label} screen`}
                                />
                              </label>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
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
                        <button className="btn" type="submit">
                          {isNew ? 'Create user' : 'Save changes'}
                        </button>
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
