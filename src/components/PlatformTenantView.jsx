import { useEffect, useState } from 'react'

import { EmptyState, Spinner } from '@/components/ui'
import { SECTIONS } from '@/lib/sections'
import { http } from '@/services/api'

const label = (key) => SECTIONS.find(([k]) => k === key)?.[1] ?? key
const screensOf = (role) => SECTIONS.map(([k]) => k).filter((k) => role.permissions?.[k]?.view)

/**
 * What the platform Owner sees on Team & roles, Roles and User management: pick any active business and
 * read its roles, people and screen access. Read only; each look is recorded in that business's activity log.
 */
export default function PlatformTenantView({ view }) {
  const [list, setList] = useState(null)
  const [id, setId] = useState('')
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    http
      .get('/platform/businesses')
      .then(setList)
      .catch((e) => setError(e.message))
  }, [])

  const pick = (value) => {
    setId(value)
    setDetail(null)
    if (!value) return
    setLoading(true)
    http
      .get(`/platform/businesses/${value}`)
      .then(setDetail)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }

  return (
    <div className="stack">
      <div className="card">
        <h2 style={{ margin: 0 }}>{view === 'users' ? 'Users by business' : 'Teams & roles by business'}</h2>
        <p className="hint" style={{ margin: '4px 0 0' }}>
          You are the platform Owner. Choose a business to see its {view === 'users' ? 'people' : 'roles and team'}. Read only.
        </p>
        <div className="sm-picker">
          <label className="strong" htmlFor="platform-business">
            Select Business
          </label>
          <select
            id="platform-business"
            className="input sm-select"
            value={id}
            onChange={(e) => pick(e.target.value)}
          >
            <option value="">Choose a business…</option>
            {(list ?? []).map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.activeUsers} active)
              </option>
            ))}
          </select>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {list && list.length === 0 && (
          <EmptyState title="No active businesses yet" text="Businesses appear once they have an active user." />
        )}
      </div>

      {loading && <Spinner label="Loading…" />}

      {detail && view !== 'users' && (
        <div className="card">
          <h2 style={{ margin: 0 }}>Roles in {detail.summary.name}</h2>
          <table className="table responsive" style={{ marginTop: 8 }}>
            <thead>
              <tr>
                <th>Role</th>
                <th>People</th>
                <th>Screens</th>
              </tr>
            </thead>
            <tbody>
              {detail.roles.map((r) => (
                <tr key={r.id}>
                  <td>
                    <span className="strong">{r.name}</span>
                    {r.description && <div className="hint">{r.description}</div>}
                  </td>
                  <td>{r.people}</td>
                  <td>{r.locked ? 'All screens' : screensOf(r).map(label).join(', ') || 'None'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {detail && (
        <div className="card">
          <h2 style={{ margin: 0 }}>{view === 'users' ? 'People' : 'Team members'} in {detail.summary.name}</h2>
          <table className="table responsive" style={{ marginTop: 8 }}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Status</th>
                <th>Screens</th>
              </tr>
            </thead>
            <tbody>
              {detail.users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className="strong">{u.name}</div>
                    <div className="hint">{u.contact}</div>
                  </td>
                  <td>{u.role}</td>
                  <td>
                    <span className={`badge ${u.isActive ? 'badge-green' : 'badge-grey'}`}>
                      {u.isActive ? 'Active' : 'Deactivated'}
                    </span>
                  </td>
                  <td>{u.screens.map(label).join(', ') || 'None'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {detail && view !== 'users' && detail.activity.length > 0 && (
        <div className="card">
          <h2>Recent activity</h2>
          {detail.activity.slice(0, 8).map((a) => (
            <p key={a.id} className="hint" style={{ margin: '0 0 6px' }}>
              <strong>{a.userName || 'System'}</strong> – {a.action} {a.entity.toLowerCase()}
              {a.details ? ` (${a.details})` : ''}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}
