import { useEffect, useState } from 'react'

import { BusyButton, EmptyState, Spinner } from '@/components/ui'
import usePermissions from '@/hooks/usePermissions'
import { SECTIONS } from '@/lib/sections'
import { http } from '@/services/api'

const label = (key) => SECTIONS.find(([k]) => k === key)?.[1] ?? key

/**
 * All businesses (platform Owner only, read only). Lists every active business and, on request, its people,
 * roles, screen access and recent activity. Every look is recorded in that business's activity log.
 */
export default function BusinessesPage() {
  const { isPlatformOwner } = usePermissions()
  const [list, setList] = useState(null)
  const [detail, setDetail] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isPlatformOwner) return
    http
      .get('/platform/businesses')
      .then(setList)
      .catch((e) => setError(e.message))
  }, [isPlatformOwner])

  if (!isPlatformOwner)
    return (
      <div className="card access-denied">
        <h2>Only the platform Owner can see all businesses</h2>
        <p className="hint">You can see your own business’s screens and data.</p>
      </div>
    )

  const open = (id) =>
    http
      .get(`/platform/businesses/${id}`)
      .then(setDetail)
      .catch((e) => setError(e.message))

  return (
    <div className="rm">
      {error && (
        <p className="error rm-note" role="alert">
          {error}
        </p>
      )}
      <section className="card rm-card" aria-labelledby="biz-title">
        <header className="rm-head">
          <div>
            <h2 id="biz-title">Active businesses</h2>
            <p className="hint">{list ? `${list.length} active` : 'Loading…'}. Read only.</p>
          </div>
        </header>
        {!list && !error ? (
          <Spinner label="Loading businesses…" />
        ) : list && list.length === 0 ? (
          <EmptyState
            title="No active businesses yet"
            text="Businesses appear once they have an active user."
          />
        ) : (
          <table className="table rm-table">
            <thead>
              <tr>
                <th>Business</th>
                <th>People</th>
                <th>Roles</th>
                <th>Customers</th>
                <th>Products</th>
                <th>Sales</th>
                <th>Quotes &amp; invoices</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {(list ?? []).map((b) => (
                <tr key={b.id} aria-selected={detail?.summary.id === b.id}>
                  <td>
                    <span className="strong">{b.name}</span>
                    {b.businessType && <span className="hint rm-desc">{b.businessType}</span>}
                  </td>
                  <td>
                    {b.activeUsers} of {b.users}
                  </td>
                  <td>{b.roles}</td>
                  <td>{b.customers}</td>
                  <td>{b.products}</td>
                  <td>{b.sales}</td>
                  <td>{b.quotes}</td>
                  <td>
                    <BusyButton
                      busyText="Opening…"
                      className="btn btn-link"
                      type="button"
                      aria-label={`View ${b.name}`}
                      onClick={() => open(b.id)}
                    >
                      View
                    </BusyButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {detail && (
        <section className="card rm-card" aria-label={`${detail.summary.name} details`}>
          <header className="rm-head">
            <div>
              <h2>{detail.summary.name}</h2>
              <p className="hint">People, roles and screen access</p>
            </div>
            <button className="btn btn-ghost" type="button" onClick={() => setDetail(null)}>
              Close
            </button>
          </header>
          <table className="table rm-table">
            <thead>
              <tr>
                <th>Person</th>
                <th>Role</th>
                <th>Status</th>
                <th>Screens</th>
              </tr>
            </thead>
            <tbody>
              {detail.users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <span className="strong">{u.name}</span>
                    <span className="hint rm-desc">{u.contact}</span>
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
          <h3 style={{ marginTop: 16 }}>Recent activity</h3>
          {detail.activity.length === 0 ? (
            <p className="hint">No activity yet.</p>
          ) : (
            detail.activity.slice(0, 8).map((a) => (
              <p key={a.id} className="hint" style={{ margin: '0 0 6px' }}>
                <strong>{a.userName || 'System'}</strong> – {a.action} {a.entity.toLowerCase()}
                {a.details ? ` (${a.details})` : ''}
              </p>
            ))
          )}
        </section>
      )}
    </div>
  )
}
