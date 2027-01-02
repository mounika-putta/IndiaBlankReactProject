import { Fragment, useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import DocumentView from '@/components/DocumentView'
import { BusyButton, EmptyState, Field, PeriodChips, Spinner } from '@/components/ui'
import BusinessMark from '@/components/BusinessMark'
import usePermissions from '@/hooks/usePermissions'
import { findByEmail } from '@/lib/customers'
import {
  balanceOf,
  displayStatus,
  docNumber,
  inTab,
  openedFromUrl,
  STATUS_TONE,
  TABS,
} from '@/lib/documents'
import { money, shortDate, todayIso, uid } from '@/lib/format'
import { navigate } from '@/lib/router'
import { contactErrors } from '@/lib/validation'
import { saveCustomer } from '@/store/slices/customerSlice'
import { fetchProducts, saveProduct } from '@/store/slices/productSlice'
import {
  convertQuoteToInvoice,
  convertQuoteToSale,
  recordInvoicePayment,
  saveQuote,
} from '@/store/slices/quoteSlice'

function QuoteList() {
  const dispatch = useDispatch()
  const quotes = useSelector((s) => s.quotes.items)
  const loading = useSelector((s) => s.quotes.status === 'loading')
  const { can } = usePermissions()
  const [tab, setTab] = useState('All')
  const [openId, setOpenId] = useState(openedFromUrl) // set when arriving from Add sale
  const shown = quotes.filter((q) => inTab(q, tab))
  const opened = quotes.find((q) => q.id === openId)
  // On the Receipts tab an invoice that has been paid against is shown as its receipt.
  const viewAs = (q) => (tab === 'Receipts' && q.type === 'Invoice' ? 'Receipt' : q.type)
  return (
    <div className="two-col" style={opened ? undefined : { gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <div className="card">
        <div className="row-between" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <PeriodChips value={tab} onChange={setTab} options={TABS} />
          {can('quotes', 'add') && quotes.length > 0 && (
            <a className="btn btn-soft" href="/invoices/new">
              + New invoice
            </a>
          )}
        </div>
        {quotes.length === 0 && loading ? (
          <Spinner label="Loading quotes and invoices…" />
        ) : quotes.length === 0 ? (
          <EmptyState
            title="No quotes or invoices yet"
            text="Quotes can be written with free-text lines – no product list needed."
            action={
              can('quotes', 'add') && (
                <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
                  <a className="btn" href="/quotes/new">
                    + New quote
                  </a>
                  <a className="btn btn-soft" href="/invoices/new">
                    + New invoice
                  </a>
                </div>
              )
            }
          />
        ) : shown.length === 0 ? (
          <EmptyState
            title={`No ${tab.toLowerCase()} yet`}
            text={
              tab === 'Receipts'
                ? 'A receipt appears here once a payment is recorded on an invoice.'
                : 'Nothing to show on this tab yet.'
            }
          />
        ) : (
          <table className="table responsive">
            <thead>
              <tr>
                <th>Customer</th>
                <th className="hide-sm">Number</th>
                <th className="hide-sm">Date</th>
                <th>Status</th>
                <th className="num">Total</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((q) => {
                const status = displayStatus(q)
                return (
                  <tr key={q.id} aria-selected={q.id === openId}>
                    <td className="strong">{q.customerName}</td>
                    <td className="hide-sm">{docNumber(q, viewAs(q))}</td>
                    <td className="hide-sm">{shortDate(q.date)}</td>
                    <td>
                      <span className={`badge badge-${STATUS_TONE[status] ?? 'grey'}`}>
                        {status}
                      </span>
                    </td>
                    <td className="num strong">{money(q.total)}</td>
                    <td className="num">
                      <button
                        className="btn btn-link"
                        onClick={() => setOpenId(q.id === openId ? null : q.id)}
                      >
                        View
                      </button>
                      {q.type === 'Quote' &&
                        !q.convertedSaleId &&
                        can('sales', 'add') &&
                        can('quotes', 'edit') && (
                          <BusyButton
                            busyText="Converting…"
                            className="btn btn-link"
                            onClick={() => dispatch(convertQuoteToSale(q.id))}
                          >
                            Convert to sale
                          </BusyButton>
                        )}
                      {q.type === 'Quote' && can('quotes', 'edit') && (
                        <BusyButton
                          busyText="Converting…"
                          className="btn btn-link"
                          onClick={() => dispatch(convertQuoteToInvoice(q.id))}
                        >
                          Make invoice
                        </BusyButton>
                      )}
                      {q.type === 'Invoice' &&
                        !['Paid', 'Cancelled', 'Draft'].includes(q.status) &&
                        can('quotes', 'edit') && (
                          <BusyButton
                            busyText="Saving…"
                            className="btn btn-link"
                            onClick={() =>
                              dispatch(recordInvoicePayment({ id: q.id, amount: balanceOf(q) }))
                            }
                          >
                            Mark paid
                          </BusyButton>
                        )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
      {opened && (
        <DocumentView
          key={`${opened.id}-${viewAs(opened)}`}
          doc={opened}
          view={viewAs(opened)}
          onClose={() => setOpenId(null)}
        />
      )}
    </div>
  )
}

function NewQuote({ docType = 'Quote' }) {
  const isInvoice = docType === 'Invoice'
  const noun = isInvoice ? 'invoice' : 'quote'
  const dispatch = useDispatch()
  const customers = useSelector((s) => s.customers.items)
  const customerStatus = useSelector((s) => s.customers.status)
  const products = useSelector((s) => s.products.items)
  const business = useSelector((s) => s.settings.business)
  const productList = useSelector((s) => s.settings.productList)
  const stockCounting = useSelector((s) => s.settings.stockCounting)
  const productStatus = useSelector((s) => s.products.status)
  const { can } = usePermissions()
  const useProducts = productList && can('products')
  const [loadingProducts, setLoadingProducts] = useState(false)
  const [details, setDetails] = useState({ phone: '', email: '', address: '' })
  const [busy, setBusy] = useState(null) // which button's action is running
  const [customer, setCustomer] = useState('')
  const [lines, setLines] = useState([{ description: '', qty: '1', price: '' }])
  const [validUntil, setValidUntil] = useState('')
  const [notes, setNotes] = useState('')
  const [errors, setErrors] = useState({})

  const setLine = (i, p) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...p } : l)))
  const filled = lines.filter((l) => l.description.trim() || Number(l.price) > 0)
  const lineTotal = (l) => (Number(l.qty) || 0) * (Number(l.price) || 0)
  const total = filled.reduce((n, l) => n + lineTotal(l), 0)
  const match = customers.find((c) => c.name.toLowerCase() === customer.trim().toLowerCase())
  // Anyone not on the list yet is added to Customers when the document is saved.
  const isNewCustomer =
    Boolean(customer.trim()) && !match && customerStatus === 'ready' && can('customers', 'add')
  const emailOwner = isNewCustomer ? findByEmail(customers, details.email) : undefined
  // A typed item that is not in the product list yet is added to it when the document is saved.
  const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()
  const isNewItem = (l) =>
    useProducts &&
    can('products', 'add') &&
    productStatus === 'ready' &&
    Boolean(l.description.trim()) &&
    !products.some((p) => sameName(p.name, l.description))
  const patchDetails = (p) => setDetails((d) => ({ ...d, ...p }))

  // Fetch the latest products and prices to pick from.
  useEffect(() => {
    if (!useProducts) return
    setLoadingProducts(true)
    dispatch(fetchProducts()).finally(() => setLoadingProducts(false))
  }, [useProducts, dispatch])

  const build = (status, type = docType) => {
    const next = {}
    if (!customer.trim()) next.customer = 'Enter a customer name.'
    if (!filled.some((l) => Number(l.price) > 0)) next.lines = 'Add at least one line with a price.'
    else if (filled.some((l) => isNewItem(l) && !(Number(l.price) > 0)))
      next.lines = 'Enter a price for each new item.'
    else if (filled.some((l) => isNewItem(l) && l.stock && !/^\d+$/.test(l.stock)))
      next.lines = 'Stock must be a whole number, 0 or more.'
    if (isNewCustomer) Object.assign(next, contactErrors(details.phone, details.email))
    if (emailOwner) next.email = `${emailOwner.name} already uses this email address.`
    setErrors(next)
    if (Object.keys(next).length) return null
    return {
      id: uid(),
      type,
      status,
      date: todayIso(),
      validUntil: validUntil || undefined,
      notes: notes.trim() || undefined,
      customerId: match?.id,
      customerName: customer.trim(),
      total,
      amountPaid: 0,
      lines: filled.map((l) => ({
        description: l.description.trim() || 'Item',
        qty: Number(l.qty) || 1,
        price: Number(l.price) || 0,
      })),
    }
  }
  /** Saves the quote on the server and resolves with the saved record (or null if invalid). */
  const save = async (status, message, type) => {
    const q = build(status, type)
    if (!q) return null
    try {
      if (isNewCustomer) {
        const added = await dispatch(
          saveCustomer({
            item: {
              id: uid(),
              name: q.customerName,
              phone: details.phone.trim(),
              email: details.email.trim(),
              address: details.address.trim(),
            },
            message: 'Customer added',
          }),
        ).unwrap()
        q.customerId = added.id
      }
      const added = []
      for (const l of filled.filter(isNewItem)) {
        if (added.some((name) => sameName(name, l.description))) continue
        added.push(l.description)
        const trackStock = stockCounting && Boolean(l.stock)
        await dispatch(
          saveProduct({
            item: {
              id: uid(),
              name: l.description.trim(),
              price: Number(l.price),
              category: 'General', // categories are required; it can be changed under Products
              trackStock,
              stock: trackStock ? Number(l.stock) : undefined,
            },
            message: 'Product added',
          }),
        ).unwrap()
      }
      return await dispatch(saveQuote({ item: q, message })).unwrap()
    } catch {
      return null // the error toast is shown by the ui slice
    }
  }

  /** Runs one button's action, showing its spinner and blocking the others until it ends. */
  const run = async (name, action) => {
    if (busy) return
    setBusy(name)
    try {
      await action()
    } finally {
      setBusy(null)
    }
  }
  const saveAndOpen = (name, status, message, path) =>
    run(name, async () => {
      const q = await save(status, message)
      if (q) navigate(path(q))
    })

  const convertToSale = async () => {
    const saved = await save('Sent', 'Quote saved')
    if (!saved) return
    try {
      await dispatch(convertQuoteToSale(saved.id)).unwrap()
      navigate('/sales')
    } catch {
      /* toast shown */
    }
  }
  const convertToInvoice = async () => {
    const saved = await save('Sent', 'Quote saved')
    if (!saved) return
    try {
      await dispatch(convertQuoteToInvoice(saved.id)).unwrap()
      navigate('/quotes')
    } catch {
      /* toast shown */
    }
  }

  return (
    <div className="two-col">
      <form
        className="card"
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          saveAndOpen(
            'save',
            isInvoice ? 'Unpaid' : 'Draft',
            isInvoice ? 'Invoice saved' : 'Quote saved',
            (q) => (isInvoice ? `/quotes?open=${q.id}` : '/quotes'),
          )
        }}
      >
        <Field label="Customer" error={errors.customer}>
          {(id) => (
            <>
              <input
                id={id}
                className="input"
                list="quote-customers"
                value={customer}
                onChange={(e) => setCustomer(e.target.value)}
              />
              <datalist id="quote-customers">
                {customers.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </datalist>
            </>
          )}
        </Field>
        {match && (
          <div className="grid-2">
            <Field label="Mobile number">
              {(id) => (
                <input
                  id={id}
                  className="input"
                  value={match.phone ?? ''}
                  placeholder="Not saved"
                  readOnly
                />
              )}
            </Field>
            <Field label="Email address">
              {(id) => (
                <input
                  id={id}
                  className="input"
                  value={match.email ?? ''}
                  placeholder="Not saved"
                  readOnly
                />
              )}
            </Field>
          </div>
        )}
        {isNewCustomer && (
          <>
            <p className="hint" style={{ marginTop: -8, marginBottom: 12 }}>
              New customer – they will be added to Customers when you save.
            </p>
            <div className="grid-2">
              <Field label="Phone number" error={errors.phone} required>
                {(id) => (
                  <input
                    id={id}
                    className="input"
                    type="tel"
                    value={details.phone}
                    onChange={(e) => patchDetails({ phone: e.target.value })}
                  />
                )}
              </Field>
              <Field
                label="Email address"
                required
                error={
                  emailOwner ? `${emailOwner.name} already uses this email address.` : errors.email
                }
              >
                {(id) => (
                  <input
                    id={id}
                    className="input"
                    type="email"
                    value={details.email}
                    onChange={(e) => patchDetails({ email: e.target.value })}
                  />
                )}
              </Field>
            </div>
            {emailOwner && (
              <button
                type="button"
                className="btn btn-link"
                style={{ marginTop: -8, marginBottom: 8 }}
                onClick={() => setCustomer(emailOwner.name)}
              >
                Use {emailOwner.name} instead
              </button>
            )}
            <Field label="Address (optional)">
              {(id) => (
                <input
                  id={id}
                  className="input"
                  value={details.address}
                  onChange={(e) => patchDetails({ address: e.target.value })}
                />
              )}
            </Field>
          </>
        )}

        <div className="field">
          <span className="label">Items (type freely or pick a product)</span>
          {loadingProducts && products.length === 0 && <Spinner label="Loading products…" />}
          {lines.map((l, i) => (
            <Fragment key={i}>
              <div className="items-line">
                <input
                  className="input"
                  aria-label={`Line ${i + 1} description`}
                  placeholder={useProducts ? 'Type or pick a product…' : 'Description'}
                  list={useProducts ? 'quote-products' : undefined}
                  value={l.description}
                  onChange={(e) => {
                    const p = useProducts && products.find((x) => x.name === e.target.value)
                    setLine(i, {
                      description: e.target.value,
                      ...(p?.price != null ? { price: String(p.price) } : {}),
                    })
                  }}
                />
                <input
                  className="input"
                  type="number"
                  min={1}
                  aria-label={`Line ${i + 1} quantity`}
                  value={l.qty}
                  onChange={(e) => setLine(i, { qty: e.target.value })}
                />
                <input
                  className="input"
                  type="number"
                  min={0}
                  aria-label={`Line ${i + 1} price`}
                  placeholder="Price"
                  value={l.price}
                  onChange={(e) => setLine(i, { price: e.target.value })}
                />
                {lines.length > 1 ? (
                  <button
                    type="button"
                    className="btn btn-link"
                    style={{ padding: 0 }}
                    aria-label={`Remove line ${i + 1}`}
                    onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}
                  >
                    ✕
                  </button>
                ) : (
                  <span />
                )}
              </div>
              {isNewItem(l) && (
                <Field
                  label={`New item – added to Products & stock when you save`}
                  hint={stockCounting ? 'Leave the stock empty for a service.' : undefined}
                >
                  {(id) =>
                    stockCounting && (
                      <input
                        id={id}
                        className="input"
                        type="number"
                        min={0}
                        aria-label={`Line ${i + 1} stock`}
                        placeholder="Stock quantity"
                        value={l.stock ?? ''}
                        onChange={(e) => setLine(i, { stock: e.target.value })}
                      />
                    )
                  }
                </Field>
              )}
            </Fragment>
          ))}
          {useProducts && (
            <datalist id="quote-products">
              {products.map((p) => (
                <option key={p.id} value={p.name}>
                  {p.name}
                </option>
              ))}
            </datalist>
          )}
          {errors.lines && (
            <span className="error" role="alert">
              {errors.lines}
            </span>
          )}
          <button
            type="button"
            className="btn btn-link"
            style={{ alignSelf: 'flex-start' }}
            onClick={() => setLines((ls) => [...ls, { description: '', qty: '1', price: '' }])}
          >
            + Add another line
          </button>
        </div>

        <div className="grid-2">
          <Field label={isInvoice ? 'Due date (optional)' : 'Valid until (optional)'}>
            {(id) => (
              <input
                id={id}
                className="input"
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
              />
            )}
          </Field>
          <Field label="Notes (optional)">
            {(id) => (
              <input
                id={id}
                className="input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            )}
          </Field>
        </div>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <BusyButton type="submit" busy={busy === 'save'} busyText="Saving…" disabled={!!busy}>
            Save {noun}
          </BusyButton>
          {isInvoice && (
            <BusyButton
              className="btn btn-ghost"
              type="button"
              busy={busy === 'draft'}
              busyText="Saving…"
              disabled={!!busy}
              onClick={() =>
                saveAndOpen('draft', 'Draft', 'Invoice saved as draft', () => '/quotes')
              }
            >
              Save as draft
            </BusyButton>
          )}
          <BusyButton
            className="btn btn-ghost"
            type="button"
            busy={busy === 'sent'}
            busyText="Saving…"
            disabled={!!busy}
            onClick={() =>
              saveAndOpen(
                'sent',
                'Sent',
                `${isInvoice ? 'Invoice' : 'Quote'} saved and marked as sent`,
                () => '/quotes',
              )
            }
          >
            Mark as sent
          </BusyButton>
          <button className="btn btn-link" type="button" onClick={() => window.print()}>
            Download PDF
          </button>
        </div>
        <p className="hint" style={{ marginTop: 12 }}>
          No product list needed – just type what you are quoting.
        </p>
      </form>

      <aside className="stack">
        <div className="card">
          <h2>Preview</h2>
          <div className="doc-preview print-area">
            <div className="head">
              <BusinessMark business={business} />
              <div>
                <strong>{business.name || 'Your business'}</strong>
                <small>{isInvoice ? 'INVOICE' : 'QUOTATION'}</small>
              </div>
            </div>
            <p className="strong">To: {customer || '—'}</p>
            {validUntil && (
              <p className="hint">
                {isInvoice ? 'Due' : 'Valid until'} {shortDate(validUntil)}
              </p>
            )}
            <table className="table" style={{ marginTop: 8 }}>
              <tbody>
                {filled.map((l, i) => (
                  <tr key={i}>
                    <td>
                      {l.description || 'Item'}
                      {Number(l.qty) > 1 ? ` × ${l.qty}` : ''}
                    </td>
                    <td className="num">{money(lineTotal(l))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="summary-total">
              <span>Total</span>
              <strong>{money(total)}</strong>
            </div>
            {notes && (
              <p className="hint" style={{ marginTop: 8 }}>
                {notes}
              </p>
            )}
          </div>
        </div>
        {!isInvoice && can('quotes', 'edit') && (
          <>
            {can('sales', 'add') && (
              <BusyButton
                className="btn btn-green btn-block"
                type="button"
                busy={busy === 'sale'}
                busyText="Converting…"
                disabled={!!busy}
                onClick={() => run('sale', convertToSale)}
              >
                Convert to sale
              </BusyButton>
            )}
            <BusyButton
              className="btn btn-ghost btn-block"
              type="button"
              busy={busy === 'invoice'}
              busyText="Converting…"
              disabled={!!busy}
              onClick={() => run('invoice', convertToInvoice)}
            >
              Convert to invoice
            </BusyButton>
          </>
        )}
      </aside>
    </div>
  )
}

export default function QuotesPage({ mode, docType }) {
  return mode === 'new' ? <NewQuote docType={docType} /> : <QuoteList />
}
