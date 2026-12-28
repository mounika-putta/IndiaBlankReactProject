import { useDispatch, useSelector } from 'react-redux'
import usePermissions from '@/hooks/usePermissions'
import { removeCustomer, saveCustomer } from '@/store/slices/customerSlice'
import { useState } from 'react'
import { EmptyState, Field } from '@/components/ui'
import { initials, money, shortDate, uid } from '@/lib/format'
const blank = () => ({ id: uid(), name: '' })
export default function CustomersPage() {
  const dispatch = useDispatch()
  const { can } = usePermissions()
  const customers = useSelector((s) => s.customers.items)
  const sales = useSelector((s) => s.sales.items)
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null)
  const [nameError, setNameError] = useState('')
  const q = query.trim().toLowerCase()
  const list = customers.filter((c) =>
    [c.name, c.phone, c.email].some((v) => v?.toLowerCase().includes(q)),
  )
  const history = editing ? sales.filter((s) => s.customerId === editing.id) : []
  const patch = (p) => setEditing((c) => (c ? { ...c, ...p } : c))
  const submit = (e) => {
    e.preventDefault()
    if (!editing) return
    if (!editing.name.trim()) {
      setNameError('Customer name is required.')
      return
    }
    dispatch(
      saveCustomer({ item: { ...editing, name: editing.name.trim() }, message: 'Customer saved' }),
    )
      .unwrap()
      .then(() => {
        setEditing(null)
        setNameError('')
      })
      .catch(() => {}) // the error toast is shown by the ui slice
  }

  const isExisting = editing ? customers.some((c) => c.id === editing.id) : false
  const canSave = isExisting ? can('customers', 'edit') : can('customers', 'add')

  const remove = () => {
    if (!window.confirm(`Delete ${editing.name}? Their past sales are kept.`)) return
    dispatch(removeCustomer({ id: editing.id, message: 'Customer deleted' }))
      .unwrap()
      .then(() => setEditing(null))
      .catch(() => {})
  }
  return (
    <div className="two-col">
      <div className="card">
        <div className="row-between" style={{ marginBottom: 12 }}>
          <input
            className="input"
            type="search"
            placeholder="Search by name, phone or email"
            aria-label="Search customers"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {can('customers', 'add') && (
            <button className="btn" onClick={() => setEditing(blank())}>
              + Add customer
            </button>
          )}
        </div>

        {customers.length === 0 ? (
          <EmptyState
            title="No customers yet"
            text="Save customer details once and reuse them on every sale and quote."
            action={
              can('customers', 'add') && (
                <button className="btn" onClick={() => setEditing(blank())}>
                  + Add your first customer
                </button>
              )
            }
          />
        ) : list.length === 0 ? (
          <EmptyState title="No matches" text={`Nobody matches “${query}”.`} />
        ) : (
          <table className="table responsive">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Phone</th>
                <th>Email</th>
                <th className="num">Sales</th>
              </tr>
            </thead>
            <tbody>
              {list.map((c) => {
                const n = sales.filter((s) => s.customerId === c.id).length
                return (
                  <tr
                    key={c.id}
                    data-selectable="true"
                    aria-selected={editing?.id === c.id}
                    tabIndex={0}
                    onClick={() => setEditing(c)}
                    onKeyDown={(e) => e.key === 'Enter' && setEditing(c)}
                  >
                    <td className="strong">
                      <span className="avatar-sm" aria-hidden="true">
                        {initials(c.name)}
                      </span>
                      {c.name}
                    </td>
                    <td className="hide-sm">{c.phone ?? '–'}</td>
                    <td className="hide-sm">{c.email ?? '–'}</td>
                    <td className="num">{n}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      <aside className="stack">
        {editing ? (
          <form className="card" onSubmit={submit} noValidate>
            <h2>{isExisting ? 'Edit customer' : 'Add customer'}</h2>
            <Field label="Customer name" error={nameError}>
              {(id) => (
                <input
                  id={id}
                  className="input"
                  value={editing.name}
                  onChange={(e) => patch({ name: e.target.value })}
                />
              )}
            </Field>
            <Field label="Phone number (optional)">
              {(id) => (
                <input
                  id={id}
                  className="input"
                  type="tel"
                  value={editing.phone ?? ''}
                  onChange={(e) => patch({ phone: e.target.value })}
                />
              )}
            </Field>
            <Field label="Email address (optional)" hint="Used to send quotes and invoices.">
              {(id) => (
                <input
                  id={id}
                  className="input"
                  type="email"
                  value={editing.email ?? ''}
                  onChange={(e) => patch({ email: e.target.value })}
                />
              )}
            </Field>
            <Field label="Address (optional)">
              {(id) => (
                <input
                  id={id}
                  className="input"
                  value={editing.address ?? ''}
                  onChange={(e) => patch({ address: e.target.value })}
                />
              )}
            </Field>
            <Field label="Notes (optional)">
              {(id) => (
                <textarea
                  id={id}
                  className="input"
                  value={editing.notes ?? ''}
                  onChange={(e) => patch({ notes: e.target.value })}
                />
              )}
            </Field>
            <div className="row">
              {canSave && (
                <button className="btn" type="submit">
                  Save customer
                </button>
              )}
              <button className="btn btn-link" type="button" onClick={() => setEditing(null)}>
                {canSave ? 'Cancel' : 'Close'}
              </button>
              {isExisting && can('customers', 'delete') && (
                <button
                  className="btn btn-link"
                  type="button"
                  style={{ color: 'var(--red)' }}
                  onClick={remove}
                >
                  Delete
                </button>
              )}
            </div>
          </form>
        ) : (
          <div className="card">
            <h2>Customer details</h2>
            <p className="hint">Select a customer to view or edit their details and history.</p>
          </div>
        )}

        {editing && history.length > 0 && (
          <div className="card">
            <h2>Previous sales</h2>
            {history.map((s) => (
              <div className="row-between" key={s.id} style={{ padding: '6px 0' }}>
                <span>
                  {shortDate(s.date)} · {s.lines[0]?.description}
                </span>
                <span className="strong">{money(s.total)}</span>
              </div>
            ))}
          </div>
        )}
      </aside>
    </div>
  )
}
