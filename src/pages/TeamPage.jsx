import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import AccessManagement from '@/components/AccessManagement'
import { BusyButton, Spinner } from '@/components/ui'
import PlatformTenantView from '@/components/PlatformTenantView'
import usePermissions from '@/hooks/usePermissions'
import { uniqueRoles } from '@/lib/roles'
import { fetchAudit, fetchUsers, saveUser } from '@/store/slices/userSlice'

/** Roles (View / Add / Edit / Delete per section, BRS 17.10), team members and recent activity. */
function TeamPageOwn() {
  const dispatch = useDispatch()
  const { can, isOwner } = usePermissions() // roles are the Owner's to manage and assign
  const roles = uniqueRoles(useSelector((s) => s.roles.items))
  const members = useSelector((s) => s.users.items)
  const audit = useSelector((s) => s.users.audit)
  const loading = useSelector((s) => s.users.status === 'loading' || s.roles.status === 'loading')
  useEffect(() => {
    dispatch(fetchAudit())
  }, [dispatch])

  return (
    <div className="stack">
      {isOwner ? (
        <AccessManagement />
      ) : (
        <div className="card">
          <h2 style={{ margin: 0 }}>Roles</h2>
          <p className="hint" style={{ margin: '4px 0 0' }}>
            {roles.map((r) => `${r.name} (${r.people})`).join(' · ') || 'Loading roles…'}
          </p>
        </div>
      )}

      <div className="two-col">
        <div className="card">
          <div className="row-between" style={{ marginBottom: 8 }}>
            <h2 style={{ margin: 0 }}>Team members</h2>
          </div>
          {loading ? (
            <Spinner label="Loading team…" />
          ) : (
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
                    <td>{m.role}</td>
                    <td>
                      <span className={`badge ${m.isActive ? 'badge-green' : 'badge-grey'}`}>
                        {m.isActive ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td className="num">
                      {can('team', 'edit') && m.role !== 'Owner' && (
                        <BusyButton
                          busyText="Saving…"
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
                        </BusyButton>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <aside className="stack">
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

/** The platform Owner has no business of their own: they browse every business instead. */
export default function TeamPage() {
  const { isPlatformOwner } = usePermissions()
  return isPlatformOwner ? <PlatformTenantView view="team" /> : <TeamPageOwn />
}
