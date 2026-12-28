import { todayIso } from '@/lib/format'

/** Quotes, invoices and receipts share one record type on the API (type = Quote | Invoice | Receipt). */
const PREFIX = { Quote: 'QUO', Invoice: 'INV', Receipt: 'REC' }

export const docNumber = (doc, view = doc.type) =>
  `${PREFIX[view] ?? 'DOC'}-${String(doc.id).padStart(4, '0')}`

export const balanceOf = (doc) => Math.max(0, (doc.total ?? 0) - (doc.amountPaid ?? 0))

/** BRS 8: Overdue = the due date has passed and a balance remains. Derived, never stored. */
export const isOverdue = (doc) =>
  doc.type === 'Invoice' &&
  !['Paid', 'Cancelled', 'Draft'].includes(doc.status) &&
  Boolean(doc.validUntil) &&
  doc.validUntil < todayIso() &&
  balanceOf(doc) > 0

export const displayStatus = (doc) => (isOverdue(doc) ? 'Overdue' : doc.status)

/** Status colour is always paired with the text label (BRS 14, Accessibility). */
export const STATUS_TONE = {
  Draft: 'grey',
  Sent: 'grey',
  Accepted: 'green',
  Unpaid: 'orange',
  'Part paid': 'orange',
  Paid: 'green',
  Overdue: 'red',
  Cancelled: 'grey',
}

/** A receipt exists for a receipt record, or for any invoice that has had a payment recorded. */
export const hasReceipt = (doc) =>
  doc.type === 'Receipt' || (doc.type === 'Invoice' && (doc.amountPaid ?? 0) > 0)

export const TABS = ['All', 'Quotes', 'Invoices', 'Receipts']

export const inTab = (doc, tab) =>
  tab === 'All' ||
  (tab === 'Quotes' && doc.type === 'Quote') ||
  (tab === 'Invoices' && doc.type === 'Invoice') ||
  (tab === 'Receipts' && hasReceipt(doc))

/** Reads ?open=<id> from the hash (the router drops the query part of the route). */
export const openedFromHash = () => {
  const q = window.location.hash.split('?')[1]
  const id = Number(new URLSearchParams(q ?? '').get('open'))
  return Number.isFinite(id) && id > 0 ? id : null
}
