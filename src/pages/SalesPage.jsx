import { useDispatch, useSelector } from 'react-redux'
import usePermissions from '@/hooks/usePermissions'
import { saveQuote } from '@/store/slices/quoteSlice'
import { removeSale, saveSale } from '@/store/slices/saleSlice'
import { useState } from 'react'
import { ChipGroup, EmptyState, Field, BusyButton, Spinner } from '@/components/ui'
import { money, shortDate, todayIso, uid } from '@/lib/format'
import { navigate } from '@/lib/router'
const CHANNELS = ['WhatsApp', 'Phone', 'Walk-in', 'Instagram', 'Facebook', 'Other']
const PAYMENTS = ['Paid', 'Part paid', 'Unpaid']
const payBadge = (p) =>
  p === 'Paid' ? 'badge-green' : p === 'Unpaid' ? 'badge-orange' : 'badge-grey'
/* ------------------------------ Sales list ------------------------------ */
function SalesList({ sales }) {
  const dispatch = useDispatch()
  const { can } = usePermissions()
  const loading = useSelector((s) => s.sales.status === 'loading')
  const real = sales.filter((s) => !s.draft)
  const total = real.reduce((n, s) => n + s.total, 0)
  const unpaid = real.filter((s) => s.payment !== 'Paid').reduce((n, s) => n + s.total, 0)
  return (
    <>
      <div className="stat-row">
        <div className="stat">
          <span>Sales recorded</span>
          <strong>{money(total)}</strong>
        </div>
        <div className="stat orange">
          <span>Still to be paid</span>
          <strong>{money(unpaid)}</strong>
        </div>
        <div className="stat green">
          <span>Number of sales</span>
          <strong>{real.length}</strong>
        </div>
      </div>
      <div className="card">
        {sales.length === 0 && loading ? (
          <Spinner label="Loading sales…" />
        ) : sales.length === 0 ? (
          <EmptyState
            title="No sales yet"
            text="Got an order from WhatsApp, a call or a walk-in? Record it in a few taps."
            action={
              can('sales', 'add') && (
                <button className="btn btn-green" onClick={() => navigate('/sales/new')}>
                  + Add your first sale
                </button>
              )
            }
          />
        ) : (
          <table className="table responsive">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Date</th>
                <th>Channel</th>
                <th>Payment</th>
                <th className="num">Total</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {sales.map((s) => (
                <tr key={s.id}>
                  <td>
                    <div className="strong">{s.customerName}</div>
                    <div className="hint">{s.lines.map((l) => l.description).join(', ')}</div>
                  </td>
                  <td className="hide-sm">{shortDate(s.date)}</td>
                  <td className="hide-sm">{s.channel ?? '–'}</td>
                  <td>
                    {s.draft ? (
                      <span className="badge badge-grey">Draft</span>
                    ) : (
                      <span className={`badge ${payBadge(s.payment)}`}>{s.payment}</span>
                    )}
                  </td>
                  <td className="num strong">{money(s.total)}</td>
                  <td className="num">
                    {can('sales', 'edit') && (s.draft || s.payment !== 'Paid') && (
                      <BusyButton
                        busyText="Saving…"
                        className="btn btn-link"
                        onClick={() =>
                          dispatch(
                            saveSale({
                              item: { ...s, payment: 'Paid', draft: false },
                              message: 'Marked as paid',
                            }),
                          )
                        }
                      >
                        {s.draft ? 'Finish as paid' : 'Mark paid'}
                      </BusyButton>
                    )}
                    {can('sales', 'delete') && (
                      <BusyButton
                        busyText="Cancelling…"
                        className="btn btn-link"
                        style={{ color: 'var(--red)' }}
                        onClick={() => {
                          if (
                            window.confirm(
                              `Cancel this sale for ${s.customerName}? Any stock is put back.`,
                            )
                          )
                            return dispatch(removeSale({ id: s.id, message: 'Sale cancelled' }))
                        }}
                      >
                        Cancel
                      </BusyButton>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  )
}
function AddSale() {
  const dispatch = useDispatch()
  const { can } = usePermissions()
  const canDocument = can('quotes', 'add') // invoices and receipts live under Quotes & invoices
  const customers = useSelector((s) => s.customers.items)
  const products = useSelector((s) => s.products.items)
  const settings = useSelector((s) => s.settings)
  const [customer, setCustomer] = useState('')
  const [channel, setChannel] = useState()
  const [lines, setLines] = useState([{ description: '', qty: '1', price: '' }])
  const [discount, setDiscount] = useState('0')
  const [date, setDate] = useState(todayIso())
  const [payment, setPayment] = useState('Paid')
  const [notes, setNotes] = useState('')
  const [after, setAfter] = useState('sale')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(null) // 'sale' | 'draft' while saving
  const subtotal = lines.reduce((n, l) => n + (Number(l.qty) || 0) * (Number(l.price) || 0), 0)
  const disc = Math.min(Number(discount) || 0, subtotal)
  const total = subtotal - disc
  // Quantity wanted per product (the same product can be on more than one line).
  const wanted = lines.reduce(
    (all, l) =>
      l.productId ? { ...all, [l.productId]: (all[l.productId] ?? 0) + (Number(l.qty) || 0) } : all,
    {},
  )
  const stockWarnings = settings.stockCounting
    ? products
        .filter((p) => p.trackStock && (p.stock ?? 0) < (wanted[p.id] ?? 0))
        .map((p) => `Only ${p.stock ?? 0} ${p.name} in stock.`)
    : []
  // The business may block short sales; under "when paid", unpaid sales don't take stock yet.
  const blocked =
    stockWarnings.length > 0 &&
    settings.blockInsufficientStock &&
    (settings.stockDeductWhen !== 'Paid' || payment === 'Paid')
  const setLine = (i, p) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...p } : l)))
  const save = (draft) => {
    if (saving) return
    const filled = lines.filter((l) => l.description.trim() || Number(l.price) > 0)
    // Only an amount or an item description is required (BRS 17.12).
    if (filled.length === 0) {
      setError('Add what was sold or an amount to save this sale.')
      return
    }
    if (!draft && blocked) {
      setError(`${stockWarnings.join(' ')} Reduce the quantity or add stock first.`)
      return
    }
    const match = customers.find((c) => c.name.toLowerCase() === customer.trim().toLowerCase())
    const message = draft
      ? 'Draft saved'
      : after === 'sale'
        ? 'Sale saved'
        : `Sale saved – ${after} will open next`
    const saleLines = filled.map((l) => ({
      productId: l.productId,
      description: l.description.trim() || 'Sale',
      qty: Number(l.qty) || 1,
      price: Number(l.price) || 0,
    }))
    const customerName = customer.trim() || 'Walk-in customer'
    setSaving(draft ? 'draft' : 'sale')
    dispatch(
      saveSale({
        message,
        item: {
          id: uid(), // temporary; the API assigns the real id
          date,
          customerId: match?.id,
          customerName,
          channel,
          lines: saleLines,
          discount: disc,
          payment,
          notes: notes.trim() || undefined,
          draft,
        },
      }),
    )
      .unwrap()
      .then(async (sale) => {
        // BRS 7.3: the invoice or receipt is offered after saving and never compulsory.
        if (draft || after === 'sale' || !canDocument) return navigate('/sales')
        const isReceipt = after === 'receipt'
        const docLines = saleLines.map(({ description, qty, price }) => ({
          description,
          qty,
          price,
        }))
        if (disc > 0) docLines.push({ description: 'Discount', qty: 1, price: -disc })
        try {
          const doc = await dispatch(
            saveQuote({
              message: isReceipt ? 'Receipt created' : 'Invoice created',
              item: {
                id: uid(),
                type: isReceipt ? 'Receipt' : 'Invoice',
                convertedSaleId: sale.id, // the sale looks after the stock; paying this marks it paid
                status: isReceipt ? 'Paid' : 'Unpaid',
                date,
                customerId: match?.id,
                customerName,
                total,
                amountPaid: payment === 'Paid' ? total : 0,
                notes: notes.trim() || undefined,
                lines: docLines,
              },
            }),
          ).unwrap()
          navigate(`/quotes?open=${doc.id}`)
        } catch {
          navigate('/sales') // the sale is saved; the error toast is shown by the ui slice
        }
      })
      .catch(() => {}) // the error toast is shown by the ui slice
      .finally(() => setSaving(null))
  }

  return (
    <div className="two-col">
      <form
        className="card"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          save(false)
        }}
      >
        <Field
          label="Who is it for?"
          hint="Pick a saved customer or type a name. Leave blank for a walk-in."
        >
          {(id) => (
            <>
              <input
                id={id}
                className="input"
                list="customer-list"
                value={customer}
                onChange={(e) => setCustomer(e.target.value)}
              />
              <datalist id="customer-list">
                {customers.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </datalist>
            </>
          )}
        </Field>

        <ChipGroup
          label="Where did the order come from?"
          options={CHANNELS}
          value={channel}
          onChange={setChannel}
        />

        <div className="field">
          <span className="label">What was sold?</span>
          {lines.map((l, i) => (
            <div className="items-line" key={i}>
              <input
                className="input"
                aria-label={`Item ${i + 1} description`}
                placeholder="Type a description or pick a product…"
                list={settings.productList ? 'product-list' : undefined}
                value={l.description}
                onChange={(e) => {
                  const typed = e.target.value.trim().toLowerCase()
                  const p = products.find((x) => x.name.trim().toLowerCase() === typed)
                  setLine(i, {
                    description: e.target.value,
                    productId: p?.id, // links the line to the product so stock can be updated
                    ...(p?.price != null ? { price: String(p.price) } : {}),
                  })
                }}
              />
              <input
                className="input"
                type="number"
                min={1}
                aria-label={`Item ${i + 1} quantity`}
                value={l.qty}
                onChange={(e) => setLine(i, { qty: e.target.value })}
              />
              <input
                className="input"
                type="number"
                min={0}
                inputMode="decimal"
                placeholder="R"
                aria-label={`Item ${i + 1} price`}
                value={l.price}
                onChange={(e) => setLine(i, { price: e.target.value })}
              />
              {lines.length > 1 ? (
                <button
                  type="button"
                  className="btn-link btn"
                  style={{ padding: 0 }}
                  aria-label={`Remove item ${i + 1}`}
                  onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}
                >
                  ✕
                </button>
              ) : (
                <span />
              )}
            </div>
          ))}
          {settings.productList && (
            <datalist id="product-list">
              {products.map((p) => (
                <option key={p.id} value={p.name}>
                  {p.name}
                </option>
              ))}
            </datalist>
          )}
          <button
            type="button"
            className="btn btn-link"
            style={{ alignSelf: 'flex-start' }}
            onClick={() => setLines((ls) => [...ls, { description: '', qty: '1', price: '' }])}
          >
            + Add another item
          </button>
        </div>

        <div className="grid-2">
          <Field label="Discount (optional)">
            {(id) => (
              <input
                id={id}
                className="input"
                type="number"
                min={0}
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
              />
            )}
          </Field>
          <Field label="Sale date">
            {(id) => (
              <input
                id={id}
                className="input"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            )}
          </Field>
        </div>

        <ChipGroup
          label="Payment"
          options={PAYMENTS}
          value={payment}
          onChange={(p) => {
            setPayment(p)
            if (p !== 'Paid' && after === 'receipt') setAfter('sale') // a receipt needs a payment
          }}
        />

        <Field label="Notes (optional)">
          {(id) => (
            <textarea
              id={id}
              className="input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          )}
        </Field>

        {stockWarnings.map((w) => (
          <output key={w} className="error" style={{ display: 'block', marginBottom: 8 }}>
            ⚠ {w} {blocked ? 'This sale cannot be saved.' : 'You can still save this sale.'}
          </output>
        ))}
        {error && (
          <p className="error" role="alert" style={{ marginBottom: 12 }}>
            {error}
          </p>
        )}
        {/* Mobile: main action sits at the bottom of the form. */}
        <BusyButton
          className="btn btn-green btn-block"
          type="submit"
          busy={saving === 'sale'}
          busyText="Saving…"
          disabled={Boolean(saving)}
        >
          Save sale
        </BusyButton>
      </form>

      <aside className="stack">
        <div className="card">
          <h2>Summary</h2>
          <div className="summary-line">
            <span>Items</span>
            <span>{money(subtotal)}</span>
          </div>
          <div className="summary-line">
            <span>Discount</span>
            <span>– {money(disc)}</span>
          </div>
          <div className="summary-total">
            <span>Total</span>
            <strong>{money(total)}</strong>
          </div>
          <div className={`paid-banner ${payment === 'Part paid' ? 'Part' : payment}`}>
            {payment === 'Paid'
              ? 'Marked as paid'
              : payment === 'Unpaid'
                ? 'Not paid yet'
                : 'Partly paid'}
          </div>
        </div>
        <div className="card">
          <h2>After saving…</h2>
          {[
            ['sale', 'Record sale only'],
            ['invoice', 'Create invoice'],
            ['receipt', 'Create receipt'],
          ]
            .filter(([v]) => v === 'sale' || canDocument)
            .map(([v, label]) => (
              <label className="radio" key={v}>
                <input
                  type="radio"
                  name="after"
                  checked={after === v}
                  disabled={v === 'receipt' && payment !== 'Paid'}
                  onChange={() => setAfter(v)}
                />
                {label}
              </label>
            ))}
          <p className="hint">
            An invoice is never compulsory.
            {payment !== 'Paid' && canDocument ? ' A receipt needs the sale marked as paid.' : ''}
          </p>
        </div>
        <BusyButton
          className="btn btn-link btn-block"
          type="button"
          busy={saving === 'draft'}
          busyText="Saving…"
          disabled={Boolean(saving)}
          onClick={() => save(true)}
        >
          Save as draft
        </BusyButton>
      </aside>
    </div>
  )
}
export default function SalesPage({ mode }) {
  const sales = useSelector((s) => s.sales.items)
  return mode === 'new' ? <AddSale /> : <SalesList sales={sales} />
}
