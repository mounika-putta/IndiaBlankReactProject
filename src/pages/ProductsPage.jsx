import { useDispatch, useSelector } from 'react-redux'
import usePermissions from '@/hooks/usePermissions'
import { adjustProductStock, removeProduct, saveProduct } from '@/store/slices/productSlice'
import { saveSettings } from '@/store/slices/settingsSlice'
import { useState } from 'react'
import { ChipGroup, EmptyState, Field } from '@/components/ui'
import { money, uid } from '@/lib/format'
const LOW_STOCK = 5
function StatusBadge({ p }) {
  if (!p.trackStock) return <span className="badge badge-grey">Not counted</span>
  if ((p.stock ?? 0) === 0) return <span className="badge badge-red">Out of stock</span>
  if ((p.stock ?? 0) <= LOW_STOCK) return <span className="badge badge-red">Low stock</span>
  return <span className="badge badge-green">In stock</span>
}
export default function ProductsPage() {
  const dispatch = useDispatch()
  const { can } = usePermissions()
  const canSwitch = can('team', 'edit') // module switches belong to the owner/admin
  const products = useSelector((s) => s.products.items)
  const settings = useSelector((s) => s.settings)
  const onSettings = (changes) => dispatch(saveSettings({ changes }))
  const [editing, setEditing] = useState(null)
  const [adjusting, setAdjusting] = useState(null)
  const [nameError, setNameError] = useState('')
  const patch = (p) => setEditing((c) => (c ? { ...c, ...p } : c))
  const submit = (e) => {
    e.preventDefault()
    if (!editing) return
    if (!editing.name.trim()) {
      setNameError('Product name is required.')
      return
    }
    dispatch(
      saveProduct({ item: { ...editing, name: editing.name.trim() }, message: 'Product saved' }),
    )
      .unwrap()
      .then(() => {
        setEditing(null)
        setNameError('')
      })
      .catch(() => {}) // the error toast is shown by the ui slice
  }
  const applyAdjust = (p) => {
    const qty = Number(adjusting?.qty)
    if (!Number.isFinite(qty) || qty < 0) return
    dispatch(adjustProductStock({ id: p.id, quantity: qty }))
      .unwrap()
      .then(() => setAdjusting(null))
      .catch(() => {})
  }
  return (
    <div className="two-col">
      <div>
        <div className="card switch-card">
          <strong>Switch on only what you need</strong>
          <label className="switch">
            <input
              type="checkbox"
              checked={settings.productList}
              disabled={!canSwitch}
              onChange={(e) =>
                onSettings({
                  productList: e.target.checked,
                  stockCounting: e.target.checked && settings.stockCounting,
                })
              }
            />
            Product list
          </label>
          <label className="switch">
            <input
              type="checkbox"
              checked={settings.stockCounting}
              disabled={!settings.productList || !canSwitch}
              onChange={(e) => onSettings({ stockCounting: e.target.checked })}
            />
            Stock counting
          </label>
          <span className="hint">Service business? Leave both off.</span>
        </div>

        <div className="card">
          {!settings.productList ? (
            <EmptyState
              title="Product list is switched off"
              text="You can still record sales, income and expenses without products."
              action={
                canSwitch && (
                  <button className="btn" onClick={() => onSettings({ productList: true })}>
                    Switch on product list
                  </button>
                )
              }
            />
          ) : products.length === 0 ? (
            <EmptyState
              title="No products yet"
              text="Add a product to pick it quickly when recording sales."
              action={
                can('products', 'add') && (
                  <button
                    className="btn"
                    onClick={() => setEditing({ id: uid(), name: '', trackStock: false })}
                  >
                    + Add your first product
                  </button>
                )
              }
            />
          ) : (
            <table className="table responsive">
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="num">Price</th>
                  {settings.stockCounting && <th className="num">Stock</th>}
                  {settings.stockCounting && <th>Status</th>}
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="strong">
                      <span className="avatar-sm" aria-hidden="true">
                        {p.name[0]?.toUpperCase()}
                      </span>
                      {p.name}
                    </td>
                    <td className="num">{p.price != null ? money(p.price) : '–'}</td>
                    {settings.stockCounting && (
                      <td className="num strong">
                        {adjusting?.id === p.id ? (
                          <input
                            className="input"
                            style={{ width: 80 }}
                            type="number"
                            min={0}
                            aria-label={`New quantity for ${p.name}`}
                            value={adjusting.qty}
                            onChange={(e) => setAdjusting({ id: p.id, qty: e.target.value })}
                            onKeyDown={(e) => e.key === 'Enter' && applyAdjust(p)}
                          />
                        ) : p.trackStock ? (
                          (p.stock ?? 0)
                        ) : (
                          '–'
                        )}
                      </td>
                    )}
                    {settings.stockCounting && (
                      <td>
                        <StatusBadge p={p} />
                      </td>
                    )}
                    <td className="num">
                      {settings.stockCounting &&
                        p.trackStock &&
                        can('products', 'edit') &&
                        (adjusting?.id === p.id ? (
                          <button className="btn btn-soft" onClick={() => applyAdjust(p)}>
                            Save
                          </button>
                        ) : (
                          <button
                            className="btn btn-link"
                            onClick={() => setAdjusting({ id: p.id, qty: String(p.stock ?? 0) })}
                          >
                            Adjust stock
                          </button>
                        ))}
                      {can('products', 'edit') && (
                        <button className="btn btn-link" onClick={() => setEditing(p)}>
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {settings.stockCounting && products.length > 0 && (
            <p className="tip">
              Received new stock? Tap “Adjust stock” and type the new quantity – no purchase order
              needed.
            </p>
          )}
        </div>
      </div>

      <aside>
        {settings.productList &&
          (editing ? (
            <form className="card" onSubmit={submit} noValidate>
              <h2>{typeof editing.id === 'number' ? 'Edit product' : 'Add product'}</h2>
              <Field label="Product name" error={nameError}>
                {(id) => (
                  <input
                    id={id}
                    className="input"
                    value={editing.name}
                    onChange={(e) => patch({ name: e.target.value })}
                  />
                )}
              </Field>
              <Field
                label="Selling price (optional)"
                hint="You can also type a price when making a sale."
              >
                {(id) => (
                  <input
                    id={id}
                    className="input"
                    type="number"
                    min={0}
                    inputMode="decimal"
                    value={editing.price ?? ''}
                    onChange={(e) =>
                      patch({ price: e.target.value === '' ? undefined : Number(e.target.value) })
                    }
                  />
                )}
              </Field>
              <Field label="Category (optional)">
                {(id) => (
                  <input
                    id={id}
                    className="input"
                    value={editing.category ?? ''}
                    onChange={(e) => patch({ category: e.target.value })}
                  />
                )}
              </Field>
              <Field label="SKU / product code (optional)">
                {(id) => (
                  <input
                    id={id}
                    className="input"
                    value={editing.sku ?? ''}
                    onChange={(e) => patch({ sku: e.target.value })}
                  />
                )}
              </Field>
              {settings.stockCounting && (
                <>
                  <ChipGroup
                    label="Count stock for this product?"
                    options={['Yes', 'No']}
                    value={editing.trackStock ? 'Yes' : 'No'}
                    onChange={(v) => patch({ trackStock: v === 'Yes' })}
                  />
                  {editing.trackStock && typeof editing.id !== 'number' && (
                    <Field label="Opening stock quantity">
                      {(id) => (
                        <input
                          id={id}
                          className="input"
                          type="number"
                          min={0}
                          value={editing.stock ?? 0}
                          onChange={(e) => patch({ stock: Number(e.target.value) })}
                        />
                      )}
                    </Field>
                  )}
                </>
              )}
              <div className="row">
                <button className="btn" type="submit">
                  Save product
                </button>
                <button className="btn btn-link" type="button" onClick={() => setEditing(null)}>
                  Cancel
                </button>
                {typeof editing.id === 'number' && can('products', 'delete') && (
                  <button
                    className="btn btn-link"
                    type="button"
                    style={{ color: 'var(--red)' }}
                    onClick={() => {
                      if (!window.confirm(`Delete ${editing.name}?`)) return
                      dispatch(removeProduct({ id: editing.id, message: 'Product deleted' }))
                        .unwrap()
                        .then(() => setEditing(null))
                        .catch(() => {})
                    }}
                  >
                    Delete
                  </button>
                )}
              </div>
            </form>
          ) : (
            can('products', 'add') && (
              <button
                className="btn btn-block"
                onClick={() => setEditing({ id: uid(), name: '', trackStock: false })}
              >
                + Add product
              </button>
            )
          ))}
      </aside>
    </div>
  )
}
