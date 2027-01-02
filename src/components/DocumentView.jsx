import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import BusinessMark from '@/components/BusinessMark'
import { BusyButton, Field } from '@/components/ui'
import usePermissions from '@/hooks/usePermissions'
import { balanceOf, displayStatus, docNumber, STATUS_TONE } from '@/lib/documents'
import { money, shortDate } from '@/lib/format'
import { recordInvoicePayment, saveQuote } from '@/store/slices/quoteSlice'

/**
 * Preview of a quote, invoice or receipt (BRS 8): business details when the user has given them,
 * payment status, record-payment, cancel and Save as PDF (the browser's print dialog).
 * `view` lets one invoice be shown as its receipt once money has been recorded against it.
 */
export default function DocumentView({ doc, view = doc.type, onClose }) {
  const dispatch = useDispatch()
  const { can } = usePermissions()
  const business = useSelector((s) => s.settings.business)
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')
  const [paying, setPaying] = useState(false)

  const status = displayStatus(doc)
  const balance = balanceOf(doc)
  const isReceipt = view === 'Receipt'
  const canEdit = can('quotes', 'edit')
  const open = doc.type === 'Invoice' && !['Paid', 'Cancelled'].includes(doc.status)
  const businessMissing = !business.name && !business.address && !business.vat

  const pay = (e) => {
    e.preventDefault()
    const value = Number(amount === '' ? balance : amount)
    if (!(value > 0)) return setError('Enter the amount received.')
    if (value > balance) return setError(`Only ${money(balance)} is still owing.`)
    setError('')
    setPaying(true)
    dispatch(recordInvoicePayment({ id: doc.id, amount: value }))
      .unwrap()
      .then(() => setAmount(''))
      .catch(() => {}) // the error toast is shown by the ui slice
      .finally(() => setPaying(false))
  }

  const setStatus = (next, message) =>
    dispatch(saveQuote({ item: { ...doc, status: next }, message })).catch(() => {})

  return (
    <aside className="stack">
      <div className="card">
        <div className="row-between" style={{ marginBottom: 8 }}>
          <h2 style={{ margin: 0 }}>{docNumber(doc, view)}</h2>
          <button className="btn btn-link" type="button" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="doc-preview print-area">
          <div className="head">
            <BusinessMark business={business} />
            <div>
              <strong>{business.name || 'Your business'}</strong>
              <small>{isReceipt ? 'RECEIPT' : view.toUpperCase()}</small>
            </div>
          </div>
          {(business.address || business.vat || business.regNumber) && (
            <p className="hint" style={{ marginBottom: 8 }}>
              {[
                business.address,
                business.vat && `VAT ${business.vat}`,
                business.regNumber && `Reg ${business.regNumber}`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
          <p className="strong">To: {doc.customerName}</p>
          <p className="hint">
            {docNumber(doc, view)} · {shortDate(doc.date)}
            {doc.validUntil
              ? ` · ${doc.type === 'Invoice' ? 'Due' : 'Valid until'} ${shortDate(doc.validUntil)}`
              : ''}
          </p>
          <table className="table" style={{ marginTop: 8 }}>
            <tbody>
              {doc.lines.map((l, i) => (
                <tr key={i}>
                  <td>
                    {l.description}
                    {l.qty > 1 ? ` × ${l.qty}` : ''}
                  </td>
                  <td className="num">{money(l.qty * l.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="summary-total">
            <span>Total</span>
            <strong>{money(doc.total)}</strong>
          </div>
          {doc.type !== 'Quote' && (
            <>
              <div className="summary-line">
                <span>{isReceipt ? 'Amount received' : 'Paid so far'}</span>
                <span>{money(doc.amountPaid ?? 0)}</span>
              </div>
              {!isReceipt && (
                <div className="summary-line">
                  <span>Balance owing</span>
                  <strong>{money(balance)}</strong>
                </div>
              )}
            </>
          )}
          <p style={{ marginTop: 8 }}>
            <span className={`badge badge-${STATUS_TONE[status] ?? 'grey'}`}>{status}</span>
          </p>
          {doc.notes && (
            <p className="hint" style={{ marginTop: 8 }}>
              {doc.notes}
            </p>
          )}
        </div>

        {businessMissing && doc.type !== 'Quote' && (
          <p className="tip" style={{ marginTop: 12 }}>
            Your business name, address and VAT number are not set, so they are not shown on this
            document. Add them in <a href="/settings">Settings</a> before sending a formal tax
            invoice.
          </p>
        )}

        <div className="row" style={{ flexWrap: 'wrap', marginTop: 12 }}>
          <button className="btn btn-ghost" type="button" onClick={() => window.print()}>
            Save as PDF / print
          </button>
          {canEdit && open && doc.status === 'Draft' && (
            <BusyButton
              busyText="Saving…"
              className="btn btn-link"
              type="button"
              onClick={() => setStatus('Sent', 'Invoice marked as sent')}
            >
              Mark as sent
            </BusyButton>
          )}
          {canEdit && open && (
            <BusyButton
              busyText="Cancelling…"
              className="btn btn-link"
              type="button"
              style={{ color: 'var(--red)' }}
              onClick={() => {
                if (window.confirm(`Cancel ${docNumber(doc)}? It stays on record as cancelled.`))
                  return setStatus('Cancelled', 'Invoice cancelled')
              }}
            >
              Cancel invoice
            </BusyButton>
          )}
        </div>
      </div>

      {canEdit && open && doc.status !== 'Draft' && (
        <form className="card" onSubmit={pay} noValidate>
          <h2>Record a payment</h2>
          <Field
            label="Amount received"
            error={error}
            hint={`Balance owing ${money(balance)}. Leave blank to record the full balance.`}
          >
            {(id) => (
              <input
                id={id}
                className="input"
                type="number"
                min={0}
                inputMode="decimal"
                placeholder={String(balance)}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            )}
          </Field>
          <BusyButton
            className="btn btn-green btn-block"
            type="submit"
            busy={paying}
            busyText="Recording…"
          >
            Record payment
          </BusyButton>
        </form>
      )}
    </aside>
  )
}
