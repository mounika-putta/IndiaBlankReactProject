import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { BusyButton, EmptyState, Field, Spinner } from '@/components/ui'
import usePermissions from '@/hooks/usePermissions'
import { uid } from '@/lib/format'
import { fetchCategories, removeCategory, saveCategory } from '@/store/slices/categorySlice'
import { fetchProducts } from '@/store/slices/productSlice'

export default function CategoriesPage() {
  const dispatch = useDispatch()
  const { can } = usePermissions()
  const categories = useSelector((s) => s.categories.items)
  const status = useSelector((s) => s.categories.status)
  const products = useSelector((s) => s.products.items)
  const loading = status === 'idle' || status === 'loading'
  const [editing, setEditing] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(null) // 'save' | 'delete' while the server is working

  const used = (name) => products.filter((p) => p.category === name).length

  const open = (category) => {
    if (busy) return
    setError('')
    setEditing(category)
  }

  const submit = (e) => {
    e.preventDefault()
    if (!editing || busy) return
    const name = editing.name.trim()
    if (!name) return setError('Category name is required.')
    const taken = categories.some(
      (c) => c.id !== editing.id && c.name.toLowerCase() === name.toLowerCase(),
    )
    if (taken) return setError(`${name} is already in the list.`)
    setError('')
    setBusy('save')
    dispatch(saveCategory({ ...editing, name }))
      .unwrap()
      .then(() => {
        setEditing(null)
        // A rename also changes the products that use it.
        if (typeof editing.id === 'number') dispatch(fetchProducts())
      })
      .catch((err) => setError(err.message))
      .finally(() => setBusy(null))
  }

  const remove = () => {
    const count = used(editing.name)
    if (count) return setError(`Used by ${count} product(s). Move them to another category first.`)
    if (!window.confirm(`Delete ${editing.name}?`)) return
    setBusy('delete')
    dispatch(removeCategory(editing.id))
      .unwrap()
      .then(() => setEditing(null))
      .catch((err) => setError(err.message))
      .finally(() => setBusy(null))
  }

  return (
    <div className="two-col">
      <div>
        <div className="card">
          {loading && categories.length === 0 ? (
            <Spinner label="Loading categories…" />
          ) : status === 'failed' && categories.length === 0 ? (
            <EmptyState
              title="Categories could not be loaded"
              text="Check your connection and try again."
              action={
                <button className="btn" onClick={() => dispatch(fetchCategories())}>
                  Try again
                </button>
              }
            />
          ) : categories.length === 0 ? (
            <EmptyState
              title="No categories yet"
              text="Add a category to pick it when adding products."
            />
          ) : (
            <table className="table responsive">
              <thead>
                <tr>
                  <th>Category name</th>
                  <th className="num">Products</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c.id}>
                    <td className="strong">{c.name}</td>
                    <td className="num">{used(c.name)}</td>
                    <td className="num">
                      {can('products', 'edit') && (
                        <button className="btn btn-link" onClick={() => open(c)}>
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <aside>
        {editing ? (
          <form className="card" onSubmit={submit} noValidate>
            <h2>{typeof editing.id === 'number' ? 'Edit category' : 'Add category'}</h2>
            <Field label="Category name" error={error}>
              {(id) => (
                <input
                  id={id}
                  className="input"
                  maxLength={100}
                  autoFocus
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                />
              )}
            </Field>
            <div className="row">
              <BusyButton type="submit" busy={busy === 'save'} busyText="Saving…" disabled={!!busy}>
                Save category
              </BusyButton>
              <button
                className="btn btn-link"
                type="button"
                disabled={!!busy}
                onClick={() => setEditing(null)}
              >
                Cancel
              </button>
              {typeof editing.id === 'number' && can('products', 'delete') && (
                <BusyButton
                  type="button"
                  className="btn btn-link"
                  style={{ color: 'var(--red)' }}
                  busy={busy === 'delete'}
                  busyText="Deleting…"
                  disabled={!!busy}
                  onClick={remove}
                >
                  Delete
                </BusyButton>
              )}
            </div>
          </form>
        ) : (
          can('products', 'add') && (
            <button className="btn btn-block" onClick={() => open({ id: uid(), name: '' })}>
              + Add category
            </button>
          )
        )}
      </aside>
    </div>
  )
}
