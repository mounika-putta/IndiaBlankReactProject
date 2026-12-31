import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { EyeIcon, LockIcon, PencilIcon, PlusIcon, TrashIcon } from '@/components/Icons'
import { BusyButton, EmptyState, Field, Spinner } from '@/components/ui'
import PlatformTenantView from '@/components/PlatformTenantView'
import usePermissions from '@/hooks/usePermissions'
import { initials, uid } from '@/lib/format'
import { roleKey, uniqueRoles } from '@/lib/roles'
import { SECTIONS } from '@/lib/sections'
import { fetchRoles, removeRole, saveRole } from '@/store/slices/roleSlice'
import { fetchAudit, fetchUsers, saveUser } from '@/store/slices/userSlice'

const ACTIONS = ['view', 'add', 'edit', 'delete']
const NONE = { view: false, add: false, edit: false, delete: false }
const blankRole = () => ({
  id: uid(), // temporary; the API assigns the real id
  name: '',
  description: '',
  people: 0,
  permissions: Object.fromEntries(SECTIONS.map(([k]) => [k, { ...NONE }])),
})

/**
 * Role Management (BRS 4, 17.10, BR-05): list, view, add, edit and delete roles with a
 * View / Add / Edit / Delete matrix per section, and assign roles to people. Owner only.
 * Uses the same API, store slices and look as the rest of the app.
 */
function RolesPageOwn() {
  const dispatch = useDispatch()
  const { isOwner } = usePermissions()
  const allRoles = useSelector((s) => s.roles.items)
  const roles = uniqueRoles(allRoles) // a duplicate name is never shown twice
  const members = useSelector((s) => s.users.items)
  // editor = { mode: 'view' | 'edit' | 'new', role }
  const [editor, setEditor] = useState(null)
  const [nameError, setNameError] = useState('')
  const [saving, setSaving] = useState(false)
  const rolesLoading = useSelector((s) => s.roles.status === 'loading')
  const peopleLoading = useSelector((s) => s.users.status === 'loading')

  if (!isOwner)
    return (
      <div className="card access-denied">
        <h2>Only the business owner can manage roles</h2>
        <p className="hint">Ask the owner to update your role if you need a change.</p>
      </div>
    )

  const refresh = () => {
    dispatch(fetchRoles())
    dispatch(fetchUsers())
    dispatch(fetchAudit())
  }
  const readOnly = !editor || editor.mode === 'view' || editor.role.locked
  const assignable = roles.filter((r) => !r.locked)

  const open = (mode, role) => {
    setEditor({ mode, role: JSON.parse(JSON.stringify(role)) })
    setNameError('')
  }

  const toggle = (section, action) => {
    const role = editor.role
    const cur = role.permissions[section] ?? NONE
    const value = !cur[action]
    // Ticking add/edit/delete implies view; unticking view clears the rest.
    const next = {
      ...cur,
      [action]: value,
      ...(value && action !== 'view' ? { view: true } : {}),
      ...(!value && action === 'view' ? { add: false, edit: false, delete: false } : {}),
    }
    setEditor({
      ...editor,
      role: { ...role, permissions: { ...role.permissions, [section]: next } },
    })
  }

  const submit = (e) => {
    e.preventDefault()
    if (editor.mode === 'view') return
    const role = editor.role
    const name = role.name.trim()
    if (!name) return setNameError('Give the role a name.')
    // Role names must be unique in this workspace, ignoring capital letters and extra spaces.
    if (allRoles.some((r) => r.id !== role.id && roleKey(r.name) === roleKey(name)))
      return setNameError(`A role called "${name}" already exists. Choose a different name.`)
    const isNew = editor.mode === 'new'
    setSaving(true)
    dispatch(
      saveRole({
        item: { ...role, name: role.name.trim(), description: role.description?.trim() },
        message: isNew ? 'Role added' : 'Role saved',
      }),
    )
      .unwrap()
      .then((saved) => {
        setEditor({ mode: 'view', role: saved })
        setNameError('')
        dispatch(fetchAudit())
        // Reload the list; it shows a loader until the data is back.
        return Promise.all([dispatch(fetchRoles()), dispatch(fetchUsers())])
      })
      .catch(() => {}) // the error toast is shown by the ui slice
      .finally(() => setSaving(false))
  }

  const remove = (role) => {
    if (!window.confirm(`Delete the ${role.name} role?`)) return
    dispatch(removeRole({ id: role.id, message: 'Role deleted' }))
      .unwrap()
      .then(() => {
        if (editor?.role.id === role.id) setEditor(null)
        dispatch(fetchAudit())
      })
      .catch(() => {}) // e.g. people are still in the role: the API explains in a toast
  }

  const assign = (member, roleId) =>
    dispatch(saveUser({ item: { ...member, roleId }, message: `${member.name} is now a ${roles.find((r) => r.id === roleId)?.name}` }))
      .unwrap()
      .then(refresh)
      .catch(() => {})

  const current = editor?.role
  const isNewRole = editor?.mode === 'new'
  const editing = isNewRole || editor?.mode === 'edit'
  const modeLabel = isNewRole ? 'New role' : editor?.mode === 'edit' ? 'Editing' : 'Viewing'

  return (
    <div className="stack rm">
      <div className="rm-layout">
        {/* ------------------------------ Roles list ------------------------------ */}
        <section className="card rm-card" aria-labelledby="rm-roles-title">
          <header className="rm-head">
            <div>
              <h2 id="rm-roles-title">Roles</h2>
              <p className="hint">
                {roles.length} {roles.length === 1 ? 'role' : 'roles'} in this workspace
              </p>
            </div>
            <button className="btn rm-add" type="button" onClick={() => open('new', blankRole())}>
              <PlusIcon /> Add role
            </button>
          </header>
          {rolesLoading ? (
            <Spinner label="Loading roles…" />
          ) : roles.length === 0 ? (
            <EmptyState title="No roles yet" text="Roles load here once you are signed in." />
          ) : (
            <table className="table rm-table">
              <thead>
                <tr>
                  <th>Role</th>
                  <th className="num rm-people-col">People</th>
                  <th className="rm-actions-col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {roles.map((r) => (
                  <tr key={r.id} aria-selected={current?.id === r.id}>
                    <td>
                      <div className="rm-name">
                        <span className="strong">{r.name}</span>
                        {r.locked && (
                          <span className="rm-tag">
                            <LockIcon /> Owner
                          </span>
                        )}
                      </div>
                      {r.description && <div className="hint rm-desc">{r.description}</div>}
                      <div className="hint rm-people-inline">
                        {r.people} {r.people === 1 ? 'person' : 'people'}
                      </div>
                    </td>
                    <td className="num rm-people-col">
                      <span className="rm-count">{r.people}</span>
                    </td>
                    <td className="rm-actions-col">
                      <div className="rm-actions">
                        <button
                          className="icon-btn icon-btn-view"
                          type="button"
                          title="View"
                          aria-label={`View ${r.name} role`}
                          onClick={() => open('view', r)}
                        >
                          <EyeIcon />
                        </button>
                        {r.locked ? (
                          // Not available for the Owner role: keep the slots so icons never shift.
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
                              aria-label={`Edit ${r.name} role`}
                              onClick={() => open('edit', r)}
                            >
                              <PencilIcon />
                            </button>
                            <button
                              className="icon-btn icon-btn-danger"
                              type="button"
                              title="Delete"
                              aria-label={`Delete ${r.name} role`}
                              onClick={() => remove(r)}
                            >
                              <TrashIcon />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* --------------------- Role details and permission matrix --------------------- */}
        <form className="card rm-card" onSubmit={submit} noValidate>
          {!current ? (
            <EmptyState
              title="Pick a role"
              text="View a role to see what it can do, or add a new one."
            />
          ) : (
            <>
              <header className="rm-head">
                <div>
                  <h2>{isNewRole ? 'New role' : current.name}</h2>
                  {!editing && current.description && (
                    <p className="hint">{current.description}</p>
                  )}
                </div>
                <span className={`rm-mode rm-mode-${isNewRole ? 'new' : editor.mode}`}>
                  {modeLabel}
                </span>
              </header>

              {editing && (
                <div className="grid-2">
                  <Field label="Role name" error={nameError}>
                    {(id) => (
                      <input
                        id={id}
                        className="input"
                        value={current.name}
                        onChange={(e) => {
                          setNameError('')
                          setEditor({ ...editor, role: { ...current, name: e.target.value } })
                        }}
                      />
                    )}
                  </Field>
                  <Field label="What is this role for? (optional)">
                    {(id) => (
                      <input
                        id={id}
                        className="input"
                        value={current.description ?? ''}
                        onChange={(e) =>
                          setEditor({
                            ...editor,
                            role: { ...current, description: e.target.value },
                          })
                        }
                      />
                    )}
                  </Field>
                </div>
              )}

              <div className="rm-matrix-wrap">
                <table
                  className="rm-matrix"
                  aria-label={`${current.name || 'New role'} permissions`}
                >
                  <thead>
                    <tr>
                      <th scope="col">Module</th>
                      {ACTIONS.map((a) => (
                        <th key={a} scope="col">
                          {a[0].toUpperCase() + a.slice(1)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {SECTIONS.map(([key, label]) => (
                      <tr key={key}>
                        <th scope="row">{label}</th>
                        {ACTIONS.map((a) => (
                          <td key={a}>
                            <label className="rm-check">
                              <input
                                type="checkbox"
                                disabled={readOnly}
                                checked={Boolean(current.permissions[key]?.[a])}
                                onChange={() => toggle(key, a)}
                                aria-label={`${label} – ${a}`}
                              />
                            </label>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="hint rm-note">
                {current.locked
                  ? 'The Owner role always has full control and cannot be changed.'
                  : 'Ticking Add, Edit or Delete also allows View for that module.'}
              </p>

              {!current.locked && (
                <footer className="rm-foot">
                  <div className="row">
                    {editor.mode === 'view' ? (
                      <button className="btn" type="button" onClick={() => open('edit', current)}>
                        <PencilIcon /> Edit role
                      </button>
                    ) : (
                      <>
                        <BusyButton className="btn" type="submit" busy={saving} busyText="Saving…">
                          Save role
                        </BusyButton>
                        <button
                          className="btn btn-ghost"
                          type="button"
                          onClick={() =>
                            isNewRole
                              ? setEditor(null)
                              : open('view', roles.find((r) => r.id === current.id) ?? current)
                          }
                        >
                          Cancel
                        </button>
                      </>
                    )}
                  </div>
                  {!isNewRole && (
                    <button
                      className="btn btn-danger-ghost"
                      type="button"
                      onClick={() => remove(current)}
                    >
                      <TrashIcon /> Delete role
                    </button>
                  )}
                </footer>
              )}
            </>
          )}
        </form>
      </div>

      {/* ------------------------- Assign roles to people ------------------------- */}
      <section className="card rm-card" aria-labelledby="rm-assign-title">
        <header className="rm-head">
          <div>
            <h2 id="rm-assign-title">Assign roles to people</h2>
            <p className="hint">
              Choose which role each person has. To add someone new, use Users.
            </p>
          </div>
        </header>
        {peopleLoading ? (
          <Spinner label="Loading people…" />
        ) : (
        <table className="table rm-table">
          <thead>
            <tr>
              <th>Person</th>
              <th>Role</th>
              <th className="rm-status-col">Status</th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id}>
                <td>
                  <div className="rm-person">
                    <span className="avatar-sm" aria-hidden="true">
                      {initials(m.name)}
                    </span>
                    <span>
                      <span className="strong">{m.name}</span>
                      <span className="hint rm-desc">{m.contact}</span>
                    </span>
                  </div>
                </td>
                <td>
                  {m.role === 'Owner' ? (
                    <span className="rm-tag">
                      <LockIcon /> Owner
                    </span>
                  ) : (
                    <select
                      className="input rm-select"
                      aria-label={`Role for ${m.name}`}
                      value={m.roleId}
                      onChange={(e) => assign(m, Number(e.target.value))}
                    >
                      {assignable.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  )}
                </td>
                <td className="rm-status-col">
                  <span className={`badge ${m.isActive ? 'badge-green' : 'badge-grey'}`}>
                    {m.isActive ? 'Active' : 'Deactivated'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        )}
      </section>
    </div>
  )
}

/** The platform Owner has no business of their own: they browse every business instead. */
export default function RolesPage() {
  const { isPlatformOwner } = usePermissions()
  return isPlatformOwner ? <PlatformTenantView view="team" /> : <RolesPageOwn />
}
