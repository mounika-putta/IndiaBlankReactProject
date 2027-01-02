import { useCallback, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import AttachmentViewer from '@/components/AttachmentViewer'
import { BusyButton, ChipGroup, EmptyState, Field, Spinner } from '@/components/ui'
import usePermissions from '@/hooks/usePermissions'
import { money, uid } from '@/lib/format'
import { IMAGE_TYPES, toProductImage } from '@/lib/images'
import { isLowStock } from '@/lib/stock'
import productService from '@/services/productService'
import {
  adjustProductStock,
  fetchProducts,
  removeProduct,
  saveProduct,
} from '@/store/slices/productSlice'
import { saveSettings } from '@/store/slices/settingsSlice'

const DIRECTIONS = ['Increase', 'Decrease']
const REASONS = {
  Increase: ['Stock received', 'Adjusted'],
  Decrease: ['Sold', 'Damaged', 'Adjusted'],
}

const blank = () => ({ id: uid(), name: '', trackStock: false })

/** Optional numbers: an empty box means "not set". */
const optionalNumber = (value) => (value === '' ? undefined : Number(value))

function StatusBadge({ p }) {
  if (!p.trackStock) return <span className="badge badge-grey">Not tracked</span>
  if ((p.stock ?? 0) === 0) return <span className="badge badge-red">Out of stock</span>
  if (isLowStock(p)) return <span className="badge badge-red">Low stock</span>
  return <span className="badge badge-green">In stock</span>
}

/** Manually increase or decrease stock, with an optional reason, and see the recent changes. */
function StockPanel({ product, onClose }) {
  const dispatch = useDispatch()
  const [direction, setDirection] = useState('Increase')
  const [quantity, setQuantity] = useState('')
  const [reason, setReason] = useState()
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [history, setHistory] = useState(null)
  const [busy, setBusy] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const current = product.stock ?? 0

  const submit = (e) => {
    e.preventDefault()
    if (busy) return
    const amount = Number(quantity)
    if (!Number.isInteger(amount) || amount <= 0)
      return setError('Enter a whole number greater than 0.')
    if (direction === 'Decrease' && amount > current) return setError(`Only ${current} in stock.`)
    setError('')
    setBusy(true)
    dispatch(
      adjustProductStock({
        id: product.id,
        change: direction === 'Increase' ? amount : -amount,
        reason: [reason, note.trim()].filter(Boolean).join(': ') || undefined,
      }),
    )
      .unwrap()
      .then(onClose)
      .catch(() => {}) // the error toast is shown by the ui slice
      .finally(() => setBusy(false))
  }

  const showHistory = () => {
    setLoadingHistory(true)
    productService
      .movements(product.id)
      .then((rows) => setHistory(rows ?? []))
      .catch((e) => setError(e.message))
      .finally(() => setLoadingHistory(false))
  }

  return (
    <form className="card" onSubmit={submit} noValidate>
      <h2>Adjust stock – {product.name}</h2>
      <p>
        Current quantity: <strong>{current}</strong>
      </p>
      <ChipGroup
        label="Increase or decrease?"
        options={DIRECTIONS}
        value={direction}
        onChange={(v) => {
          setDirection(v)
          setReason(undefined)
          setError('')
        }}
      />
      <Field label="Quantity" error={error}>
        {(id) => (
          <input
            id={id}
            className="input"
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        )}
      </Field>
      <ChipGroup
        label="Reason (optional)"
        options={REASONS[direction]}
        value={reason}
        onChange={(v) => setReason((old) => (old === v ? undefined : v))}
      />
      <Field label="Note (optional)">
        {(id) => (
          <input
            id={id}
            className="input"
            maxLength={180}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        )}
      </Field>
      <div className="row">
        <BusyButton type="submit" busy={busy} busyText="Updating…">
          Update stock
        </BusyButton>
        <button className="btn btn-link" type="button" disabled={busy} onClick={onClose}>
          Cancel
        </button>
      </div>
      <div className="history">
        {loadingHistory ? (
          <Spinner label="Loading stock history…" />
        ) : history === null ? (
          <button className="btn btn-link" type="button" onClick={showHistory}>
            Show stock history
          </button>
        ) : history.length === 0 ? (
          <p className="hint">No stock changes recorded yet.</p>
        ) : (
          <>
            <h3>Stock history</h3>
            <ul className="hint">
              {history.map((m) => (
                <li key={m.id}>
                  {m.change > 0 ? `+${m.change}` : m.change} → {m.quantityAfter}
                  {m.reason ? `, ${m.reason}` : ''} (
                  {new Date(m.createdAt).toLocaleDateString('en-ZA')})
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </form>
  )
}

export default function ProductsPage() {
  const dispatch = useDispatch()
  const { can } = usePermissions()
  const canSwitch = can('team', 'edit') // module switches belong to the owner/admin
  const products = useSelector((s) => s.products.items)
  const categories = useSelector((s) => s.categories.items)
  const [search, setSearch] = useState('')
  const settings = useSelector((s) => s.settings)
  const status = useSelector((s) => s.products.status)
  const loading = status === 'idle' || status === 'loading'
  const [busy, setBusy] = useState(null) // 'save' | 'delete' while the server is working
  const [readingImage, setReadingImage] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const onSettings = (changes) => {
    setSavingSettings(true)
    dispatch(saveSettings({ changes })).finally(() => setSavingSettings(false))
  }
  const [editing, setEditing] = useState(null)
  const [adjustingId, setAdjustingId] = useState(null)
  const [errors, setErrors] = useState({})
  const [viewing, setViewing] = useState(null)
  const adjusting = products.find((p) => p.id === adjustingId)
  const term = search.trim().toLowerCase()
  const shown = term
    ? products.filter((p) =>
        [p.sku, p.name, p.category].some((v) => v?.toLowerCase().includes(term)),
      )
    : products
  // A product keeps its category even if the list has not caught up with it yet.
  const options = categories.map((c) => c.name)
  if (editing?.category && !options.includes(editing.category)) options.push(editing.category)
  const closeViewer = useCallback(() => setViewing(null), [])
  const patch = (p) => setEditing((c) => (c ? { ...c, ...p } : c))

  const open = (product) => {
    if (busy) return
    setErrors({})
    setAdjustingId(null)
    setEditing(product)
  }

  // An existing product that is only now being tracked also needs its opening quantity.
  const newlyTracked = editing?.trackStock && !products.find((p) => p.id === editing.id)?.trackStock

  const pickImage = async (e) => {
    const file = e.target.files[0]
    e.target.value = '' // so the same photo can be picked again
    if (!file) return
    setReadingImage(true)
    try {
      const image = await toProductImage(file)
      patch({ image })
      setErrors((old) => ({ ...old, image: '' }))
    } catch (error) {
      setErrors((old) => ({ ...old, image: error.message }))
    } finally {
      setReadingImage(false)
    }
  }

  const view = (p) =>
    setViewing({
      fileName: `${p.name}.jpg`,
      contentType: 'image/jpeg',
      load: () => fetch(p.image).then((r) => r.blob()),
    })

  const submit = (e) => {
    e.preventDefault()
    if (!editing || busy || readingImage) return
    if (!editing.name.trim()) {
      setErrors({ name: 'Product name is required.' })
      return
    }
    if (editing.price == null || !(editing.price >= 0)) {
      setErrors({ price: 'Selling price is required (0 or more).' })
      return
    }
    if (!editing.category?.trim()) {
      setErrors({ category: 'Category is required.' })
      return
    }
    const whole = (v) => v === undefined || v === null || (Number.isInteger(v) && v >= 0)
    if (!whole(editing.stock) || !whole(editing.lowStockLevel)) {
      setErrors({ quantity: 'Quantities must be whole numbers, 0 or more.' })
      return
    }
    const item = { ...editing, name: editing.name.trim() }
    if (newlyTracked) item.stock = editing.stock ?? 0
    setBusy('save')
    dispatch(saveProduct({ item, message: 'Product saved' }))
      .unwrap()
      .then(() => {
        setEditing(null)
        setErrors({})
      })
      .catch(() => {}) // the error toast is shown by the ui slice
      .finally(() => setBusy(null))
  }

  const remove = () => {
    if (!window.confirm(`Delete ${editing.name}?`)) return
    setBusy('delete')
    dispatch(removeProduct({ id: editing.id, message: 'Product deleted' }))
      .unwrap()
      .then(() => setEditing(null))
      .catch(() => {})
      .finally(() => setBusy(null))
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
              disabled={!canSwitch || savingSettings}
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
              disabled={!settings.productList || !canSwitch || savingSettings}
              onChange={(e) => onSettings({ stockCounting: e.target.checked })}
            />
            Stock tracking
          </label>
          <span className="hint">Service business? Leave both off.</span>
          {savingSettings && <Spinner label="Saving…" />}
        </div>

        <div className="card">
          {!settings.productList ? (
            <EmptyState
              title="Product list is switched off"
              text="You can still record sales, customers, income and expenses without products."
              action={
                canSwitch && (
                  <BusyButton
                    busy={savingSettings}
                    busyText="Switching on…"
                    onClick={() => onSettings({ productList: true })}
                  >
                    Switch on product list
                  </BusyButton>
                )
              }
            />
          ) : loading && products.length === 0 ? (
            <Spinner label="Loading products…" />
          ) : status === 'failed' && products.length === 0 ? (
            <EmptyState
              title="Products could not be loaded"
              text="Check your connection and try again."
              action={
                <button className="btn" onClick={() => dispatch(fetchProducts())}>
                  Try again
                </button>
              }
            />
          ) : products.length === 0 ? (
            <EmptyState
              title="No products yet"
              text="Add a product to pick it quickly when recording sales."
              action={
                can('products', 'add') && (
                  <button className="btn" onClick={() => open(blank())}>
                    + Add your first product
                  </button>
                )
              }
            />
          ) : (
            <>
              <input
                className="input table-search"
                type="search"
                placeholder="Search by code, name or category…"
                aria-label="Search products"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <table className="table responsive">
                <thead>
                  <tr>
                    <th>Product code</th>
                    <th>Product name</th>
                    <th>Category</th>
                    <th className="num">Selling price</th>
                    {settings.stockCounting && <th className="num">Current quantity</th>}
                    {settings.stockCounting && <th>Status</th>}
                    <th>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((p) => (
                    <tr key={p.id}>
                      <td className="hide-sm">{p.sku ?? '–'}</td>
                      <td>
                        <div className="product-cell">
                          {p.image ? (
                            <button
                              type="button"
                              className="thumb-btn"
                              aria-label={`View image of ${p.name}`}
                              onClick={() => view(p)}
                            >
                              <img className="thumb" src={p.image} alt="" />
                            </button>
                          ) : (
                            <span className="avatar-sm" aria-hidden="true">
                              {p.name[0]?.toUpperCase()}
                            </span>
                          )}
                          <div>
                            <div className="strong">{p.name}</div>
                            {p.description && <div className="hint">{p.description}</div>}
                          </div>
                        </div>
                      </td>
                      <td className="hide-sm">{p.category ?? '–'}</td>
                      <td className="num">{p.price != null ? money(p.price) : '–'}</td>
                      {settings.stockCounting && (
                        <td className="num strong">{p.trackStock ? (p.stock ?? 0) : '–'}</td>
                      )}
                      {settings.stockCounting && (
                        <td>
                          <StatusBadge p={p} />
                        </td>
                      )}
                      <td className="num">
                        {settings.stockCounting && p.trackStock && can('products', 'edit') && (
                          <button
                            className="btn btn-link"
                            onClick={() => {
                              if (busy) return
                              setEditing(null)
                              setAdjustingId(p.id)
                            }}
                          >
                            Adjust stock
                          </button>
                        )}
                        {can('products', 'edit') && (
                          <button className="btn btn-link" onClick={() => open(p)}>
                            Edit
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {shown.length === 0 && <p className="hint">No products match “{search.trim()}”.</p>}
            </>
          )}
          {settings.stockCounting && products.length > 0 && (
            <p className="tip">
              Received, sold or damaged stock? Tap “Adjust stock” to increase or decrease it – no
              purchase order needed.
            </p>
          )}
        </div>
      </div>

      <aside>
        {settings.productList &&
          (editing ? (
            <form className="card" onSubmit={submit} noValidate>
              <h2>{typeof editing.id === 'number' ? 'Edit product' : 'Add product'}</h2>
              <Field label="Product name" error={errors.name}>
                {(id) => (
                  <input
                    id={id}
                    className="input"
                    maxLength={200}
                    value={editing.name}
                    onChange={(e) => patch({ name: e.target.value })}
                  />
                )}
              </Field>
              <Field
                label="Selling price"
                error={errors.price}
                hint="You can also type a price when making a sale."
              >
                {(id) => (
                  <input
                    id={id}
                    className="input"
                    type="number"
                    min={0}
                    step="0.01"
                    inputMode="decimal"
                    value={editing.price ?? ''}
                    onChange={(e) => patch({ price: optionalNumber(e.target.value) })}
                  />
                )}
              </Field>
              <Field label="Description (optional)">
                {(id) => (
                  <textarea
                    id={id}
                    className="input"
                    maxLength={1000}
                    value={editing.description ?? ''}
                    onChange={(e) => patch({ description: e.target.value })}
                  />
                )}
              </Field>
              <Field label="Category" error={errors.category}>
                {(id) => (
                  <select
                    id={id}
                    className="input"
                    value={editing.category ?? ''}
                    onChange={(e) => patch({ category: e.target.value })}
                  >
                    <option value="">Select a category</option>
                    {options.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              {options.length === 0 && (
                <p className="hint">
                  No categories yet. <a href="/categories">Add a category</a> first.
                </p>
              )}
              <Field label="Image (optional)" hint="JPG, PNG or WEBP photo" error={errors.image}>
                {(id) => (
                  <input
                    id={id}
                    className="input"
                    type="file"
                    accept={IMAGE_TYPES}
                    onChange={pickImage}
                  />
                )}
              </Field>
              {readingImage && <Spinner label="Preparing image…" />}
              {editing.image && (
                <div className="row image-preview">
                  <img className="preview" src={editing.image} alt="Product preview" />
                  <button className="btn btn-link" type="button" onClick={() => view(editing)}>
                    View
                  </button>
                  <button
                    className="btn btn-link"
                    type="button"
                    onClick={() => patch({ image: null })}
                  >
                    Remove image
                  </button>
                </div>
              )}
              {settings.stockCounting && (
                <>
                  <ChipGroup
                    label="Track stock?"
                    options={['Yes', 'No']}
                    value={editing.trackStock ? 'Yes' : 'No'}
                    onChange={(v) => patch({ trackStock: v === 'Yes' })}
                  />
                  {newlyTracked && (
                    <Field label="Opening stock quantity" error={errors.quantity}>
                      {(id) => (
                        <input
                          id={id}
                          className="input"
                          type="number"
                          min={0}
                          value={editing.stock ?? ''}
                          onChange={(e) => patch({ stock: optionalNumber(e.target.value) })}
                        />
                      )}
                    </Field>
                  )}
                  {editing.trackStock && (
                    <Field
                      label="Low-stock warning (optional)"
                      hint="Warn me when the quantity is this or less."
                      error={newlyTracked ? undefined : errors.quantity}
                    >
                      {(id) => (
                        <input
                          id={id}
                          className="input"
                          type="number"
                          min={0}
                          value={editing.lowStockLevel ?? ''}
                          onChange={(e) => patch({ lowStockLevel: optionalNumber(e.target.value) })}
                        />
                      )}
                    </Field>
                  )}
                </>
              )}
              <div className="row">
                <BusyButton
                  type="submit"
                  busy={busy === 'save'}
                  busyText="Saving…"
                  disabled={!!busy || readingImage}
                >
                  Save product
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
          ) : adjusting && settings.stockCounting ? (
            <StockPanel
              key={adjusting.id}
              product={adjusting}
              onClose={() => setAdjustingId(null)}
            />
          ) : (
            can('products', 'add') && (
              <button className="btn btn-block" onClick={() => open(blank())}>
                + Add product
              </button>
            )
          ))}
      </aside>
      {viewing && <AttachmentViewer {...viewing} onClose={closeViewer} />}
    </div>
  )
}
