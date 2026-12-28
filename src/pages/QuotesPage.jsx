import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import DocumentView from '@/components/DocumentView'
import { EmptyState, Field, PeriodChips } from '@/components/ui'
import usePermissions from '@/hooks/usePermissions'
import {
  balanceOf,
  displayStatus,
  docNumber,
  inTab,
  openedFromHash,
  STATUS_TONE,
  TABS,
} from '@/lib/documents'
import { money, shortDate, todayIso, uid } from '@/lib/format'
import { navigate } from '@/lib/router'
import {
  convertQuoteToInvoice,
  convertQuoteToSale,
  recordInvoicePayment,
  saveQuote,
} from '@/store/slices/quoteSlice'

function QuoteList() {
  const dispatch = useDispatch()
  const quotes = useSelector((s) => s.quotes.items)
  const { can } = usePermissions()
  const [tab, setTab] = useState('All')
  const [openId, setOpenId] = useState(openedFromHash) // set when arriving from Add sale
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
            <a className="btn btn-soft" href="#/invoices/new">
              + New invoice
            </a>
          )}
        </div>
        {quotes.length === 0 ? (
          <EmptyState
            title="No quotes or invoices yet"
            text="Quotes can be written with free-text lines – no product list needed."
            action={
              can('quotes', 'add') && (
                <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
                  <a className="btn" href="#/quotes/new">
                    + New quote
                  </a>
                  <a className="btn btn-soft" href="#/invoices/new">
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
                          <button
                            className="btn btn-link"
                            onClick={() => dispatch(convertQuoteToSale(q.id))}
                          >
                            Convert to sale
                          </button>
                        )}
                      {q.type === 'Quote' && can('quotes', 'edit') && (
                        <button
                          className="btn btn-link"
                          onClick={() => dispatch(convertQuoteToInvoice(q.id))}
                        >
                          Make invoice
                        </button>
                      )}
                      {q.type === 'Invoice' &&
                        !['Paid', 'Cancelled', 'Draft'].includes(q.status) &&
                        can('quotes', 'edit') && (
                          <button
                            className="btn btn-link"
                            onClick={() =>
                              dispatch(
                                recordInvoicePayment({ id: q.id, amount: balanceOf(q) }),
                              )
                            }
                          >
                            Mark paid
                          </button>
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
  const business = useSelector((s) => s.settings.business)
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

  const build = (status, type = docType) => {
    const next = {}
    if (!customer.trim()) next.customer = 'Enter a customer name.'
    if (!filled.some((l) => Number(l.price) > 0)) next.lines = 'Add at least one line with a price.'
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
      return await dispatch(saveQuote({ item: q, message })).unwrap()
    } catch {
      return null // the error toast is shown by the ui slice
    }
  }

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
          save(isInvoice ? 'Unpaid' : 'Draft', isInvoice ? 'Invoice saved' : 'Quote saved').then(
            (q) => q && navigate(isInvoice ? `/quotes?open=${q.id}` : '/quotes'),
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
          <p className="hint" style={{ marginTop: -8, marginBottom: 12 }}>
            {[match.phone, match.email].filter(Boolean).join(' · ')}
          </p>
        )}

        <div className="field">
          <span className="label">Items (type freely or pick a product)</span>
          {lines.map((l, i) => (
            <div className="items-line" key={i}>
              <input
                className="input"
                aria-label={`Line ${i + 1} description`}
                placeholder="Description"
                value={l.description}
                onChange={(e) => setLine(i, { description: e.target.value })}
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
          ))}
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
          <button className="btn" type="submit">
            Save {noun}
          </button>
          {isInvoice && (
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() =>
                save('Draft', 'Invoice saved as draft').then((q) => q && navigate('/quotes'))
              }
            >
              Save as draft
            </button>
          )}
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() =>
              save('Sent', `${isInvoice ? 'Invoice' : 'Quote'} saved and marked as sent`).then(
                (q) => q && navigate('/quotes'),
              )
            }
          >
            Mark as sent
          </button>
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
              <span className="logo-mark" style={{ background: 'var(--primary)', color: '#fff' }}>
                {(business.name || 'B')[0].toUpperCase()}
              </span>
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
        {!isInvoice && (
          <>
            <button className="btn btn-green btn-block" type="button" onClick={convertToSale}>
              Convert to sale
            </button>
            <button className="btn btn-ghost btn-block" type="button" onClick={convertToInvoice}>
              Convert to invoice
            </button>
          </>
        )}
      </aside>
    </div>
  )
}

export default function QuotesPage({ mode, docType }) {
  return mode === 'new' ? <NewQuote docType={docType} /> : <QuoteList />
}
