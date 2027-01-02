import { useCallback, useEffect, useMemo, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import AttachmentViewer from '@/components/AttachmentViewer'
import {
  BusyButton,
  ChipGroup,
  EmptyState,
  Field,
  PeriodChips,
  Spinner,
  StatCard,
} from '@/components/ui'
import usePermissions from '@/hooks/usePermissions'
import { ACCEPT, attachmentError, fileSize, toPending } from '@/lib/attachments'
import { money, shortDate, todayIso, uid } from '@/lib/format'
import { PERIODS, downloadCsv, inPeriod, sum } from '@/lib/period'
import expenseService from '@/services/expenseService'
import incomeService from '@/services/incomeService'
import { fetchExpenses, removeExpense, saveExpense } from '@/store/slices/expenseSlice'
import { fetchIncome, removeIncome, saveIncome } from '@/store/slices/incomeSlice'

const METHODS = ['Cash', 'EFT', 'Card', 'Other']
const CATEGORIES = {
  income: ['Sales', 'Services', 'Delivery fee', 'Other income'],
  expenses: [
    'Stock',
    'Rent',
    'Transport',
    'Utilities',
    'Packaging',
    'Marketing',
    'Subscriptions',
    'Wages',
    'Other',
  ],
}
const CUSTOM = 'Custom dates'
const FILTERS = [...PERIODS, CUSTOM]

const blank = (kind) => ({
  id: uid(),
  date: todayIso(),
  description: '',
  amount: '',
  category: kind === 'income' ? 'Sales' : 'Stock',
  method: 'Cash',
  attachments: [],
  removedAttachmentIds: [],
})

/** "sale:3" / "invoice:7" for the Related sale / invoice drop-down. */
const relatedValue = (x) =>
  x.saleId ? `sale:${x.saleId}` : x.invoiceId ? `invoice:${x.invoiceId}` : ''

const dateTime = (iso) =>
  new Date(/(Z|[+-]\d\d:\d\d)$/.test(iso) ? iso : `${iso}Z`).toLocaleString('en-ZA', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })

/** Income and Expenses share one screen with two tabs (BRS 17.7). */
export default function MoneyPage({ kind }) {
  const dispatch = useDispatch()
  const { can } = usePermissions()
  const income = useSelector((s) => s.income.items)
  const expenses = useSelector((s) => s.expenses.items)
  const customers = useSelector((s) => s.customers.items)
  const [period, setPeriod] = useState('This month')
  const [category, setCategory] = useState('All')
  const [from, setFrom] = useState(() => `${todayIso().slice(0, 7)}-01`)
  const [to, setTo] = useState(todayIso)
  const sales = useSelector((s) => s.sales.items)
  const quotes = useSelector((s) => s.quotes.items)
  const [viewing, setViewing] = useState(null)
  const [loaded, setLoaded] = useState({ key: '', rows: [] })
  const [draft, setDraft] = useState(() =>
    window.location.search.includes('new=1') && can(kind, 'add') ? blank(kind) : null,
  )
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(null) // 'save' | 'delete' while the server is working
  const [attaching, setAttaching] = useState(false) // picked files are being read
  const status = useSelector((s) => s[kind].status)

  const isIncome = kind === 'income'
  const list = isIncome ? income : expenses
  const loading = status === 'idle' || status === 'loading'
  const waiting = loading && list.length === 0
  const figure = (value) => (waiting ? '…' : money(value))
  const service = isIncome ? incomeService : expenseService
  const inRange = useCallback(
    (x) =>
      period === CUSTOM
        ? (!from || x.date >= from) && (!to || x.date <= to)
        : inPeriod(x.date, period),
    [period, from, to],
  )
  const filtered = useMemo(
    () =>
      list
        .filter((x) => inRange(x) && (category === 'All' || x.category === category))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [list, inRange, category],
  )
  const totalIn = sum(income.filter(inRange))
  const totalOut = sum(expenses.filter(inRange))
  const invoices = quotes.filter((q) => q.type === 'Invoice')
  const party = (x) => (isIncome ? x.customerName : x.supplier)
  const related = (x) =>
    x.saleId ? `Sale #${x.saleId}` : x.invoiceId ? `Invoice #${x.invoiceId}` : ''

  // Activity history of the entry being edited; reloaded when it is opened again after a save.
  const editingId = typeof draft?.id === 'number' ? draft.id : null
  const historyKey = `${kind}-${editingId}`
  const history = editingId !== null && loaded.key === historyKey ? loaded.rows : []
  const loadingHistory = editingId !== null && loaded.key !== historyKey
  useEffect(() => {
    if (editingId === null) return
    let stale = false
    service
      .history(editingId)
      .then((rows) => !stale && setLoaded({ key: historyKey, rows: rows ?? [] }))
      // History is extra information; the form works without it.
      .catch(() => !stale && setLoaded({ key: historyKey, rows: [] }))
    return () => {
      stale = true
    }
  }, [editingId, historyKey, service])

  const patch = (p) => setDraft((d) => ({ ...d, ...p }))
  const submit = (e) => {
    e.preventDefault()
    if (busy || attaching) return
    const next = {}
    if (!(Number(draft.amount) > 0)) next.amount = 'Enter an amount greater than 0.'
    if (!draft.description.trim())
      next.description = isIncome ? 'Say where the money came from.' : 'Say what it was for.'
    setErrors(next)
    if (Object.keys(next).length) return
    const { attachments, ...fields } = draft
    const item = {
      ...fields,
      amount: Number(draft.amount),
      description: draft.description.trim(),
      newAttachments: attachments
        .filter((a) => a.file)
        .map(({ fileName, contentType, data }) => ({ fileName, contentType, data })),
    }
    const editing = typeof draft.id === 'number'
    setBusy('save')
    dispatch(
      (isIncome ? saveIncome : saveExpense)({
        item,
        message: editing ? 'Changes saved' : isIncome ? 'Income saved' : 'Expense saved',
      }),
    )
      .unwrap()
      .then(() => setDraft(null))
      .catch(() => {}) // the error toast is shown by the ui slice
      .finally(() => setBusy(null))
  }

  const openEntry = (x) => {
    if (busy || !can(kind, 'edit')) return
    setErrors({})
    setDraft({
      ...x,
      amount: String(x.amount),
      attachments: x.attachments ?? [],
      removedAttachmentIds: [],
    })
  }

  const startNew = () => {
    if (busy) return
    setErrors({})
    setDraft(blank(kind))
  }

  const addFiles = async (e) => {
    const files = [...e.target.files]
    e.target.value = '' // so the same file can be picked again
    if (!files.length) return
    const problem = attachmentError(files, draft.attachments)
    setErrors((old) => ({ ...old, attachments: problem }))
    if (problem) return
    setAttaching(true)
    try {
      const added = await Promise.all(files.map(toPending))
      setDraft((d) => d && { ...d, attachments: [...d.attachments, ...added] })
    } catch {
      setErrors((old) => ({ ...old, attachments: 'That file could not be read.' }))
    } finally {
      setAttaching(false)
    }
  }

  const removeFile = (file) => {
    setErrors((old) => ({ ...old, attachments: '' }))
    setDraft((d) => ({
      ...d,
      attachments: d.attachments.filter((a) => a !== file),
      removedAttachmentIds: file.file
        ? d.removedAttachmentIds
        : [...d.removedAttachmentIds, file.id],
    }))
  }

  const view = (entryId, file) =>
    setViewing({
      fileName: file.fileName,
      contentType: file.contentType,
      load: file.file ? () => file.file : () => service.attachment(entryId, file.id),
    })
  const closeViewer = useCallback(() => setViewing(null), [])

  const remove = () => {
    if (!window.confirm('Delete this entry?')) return
    setBusy('delete')
    dispatch((isIncome ? removeIncome : removeExpense)({ id: draft.id, message: 'Entry deleted' }))
      .unwrap()
      .then(() => setDraft(null))
      .catch(() => {})
      .finally(() => setBusy(null))
  }

  const download = () => {
    const range = period === CUSTOM ? `${from || 'start'}-to-${to || 'today'}` : period
    const row = (type, x, who) => [
      type,
      x.date,
      x.description,
      x.category,
      x.amount,
      x.method,
      who,
      related(x),
      (type === 'Income' ? x.reference : x.notes) ?? '',
      (x.attachments ?? []).map((f) => f.fileName).join('; '),
    ]
    const total = (label, amount) => [label, '', '', '', amount]
    downloadCsv(`income-expense-summary-${range.replace(' ', '-').toLowerCase()}.csv`, [
      [
        'Type',
        'Date',
        'Description',
        'Category',
        'Amount',
        'Payment method',
        'Customer / Supplier',
        'Related sale / invoice',
        'Reference / notes',
        'Attachments',
      ],
      ...income.filter(inRange).map((x) => row('Income', x, x.customerName)),
      ...expenses.filter(inRange).map((x) => row('Expense', x, x.supplier)),
      [],
      total('Total income', totalIn),
      total('Total expenses', totalOut),
      total('Income less expenses', totalIn - totalOut),
    ])
  }

  return (
    <div className="stack">
      <div className="row-between" style={{ flexWrap: 'wrap' }}>
        <div className="tabs">
          <a href="/income" aria-current={isIncome ? 'page' : undefined}>
            Income
          </a>
          <a href="/expenses" aria-current={!isIncome ? 'page' : undefined}>
            Expenses
          </a>
        </div>
        <div className="row">
          <button className="btn btn-ghost" onClick={download} disabled={loading}>
            Download summary
          </button>
          {can(kind, 'add') && (
            <button className={`btn ${isIncome ? 'btn-green' : 'btn-orange'}`} onClick={startNew}>
              {isIncome ? '+ Income' : '+ Expense'}
            </button>
          )}
        </div>
      </div>

      <PeriodChips value={period} onChange={setPeriod} options={FILTERS} />
      {period === CUSTOM && (
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <Field label="From">
            {(id) => (
              <input
                id={id}
                className="input"
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            )}
          </Field>
          <Field label="To">
            {(id) => (
              <input
                id={id}
                className="input"
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            )}
          </Field>
        </div>
      )}
      <div className="stat-row">
        <StatCard tone="green" label="Total income" value={figure(totalIn)} />
        <StatCard tone="orange" label="Total expenses" value={figure(totalOut)} />
        <StatCard
          label="Income less expenses"
          value={figure(totalIn - totalOut)}
          note="Based on recorded entries – not audited profit"
        />
      </div>

      <div className="two-col">
        <div className="card">
          <fieldset
            className="chips"
            aria-label="Category filter"
            style={{ marginBottom: 12, border: 0, padding: 0, marginInline: 0 }}
          >
            {['All', ...CATEGORIES[kind]].map((c) => (
              <button
                key={c}
                type="button"
                className="chip"
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
              >
                {c}
              </button>
            ))}
          </fieldset>
          {waiting ? (
            <Spinner label={isIncome ? 'Loading income…' : 'Loading expenses…'} />
          ) : status === 'failed' && list.length === 0 ? (
            <EmptyState
              title={isIncome ? 'Income could not be loaded' : 'Expenses could not be loaded'}
              text="Check your connection and try again."
              action={
                <button
                  className="btn"
                  onClick={() => dispatch(isIncome ? fetchIncome() : fetchExpenses())}
                >
                  Try again
                </button>
              }
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              title={isIncome ? 'No income for this period' : 'No expenses for this period'}
              text="You can record this without any sales, products or invoices."
              action={
                can(kind, 'add') && (
                  <button className="btn" onClick={startNew}>
                    {isIncome ? '+ Add income' : '+ Add expense'}
                  </button>
                )
              }
            />
          ) : (
            <table className="table responsive">
              <thead>
                <tr>
                  <th>{isIncome ? 'Date received' : 'Date'}</th>
                  <th>Description</th>
                  <th>Category</th>
                  <th>Payment method</th>
                  <th>{isIncome ? 'Attachment' : 'Receipt / attachment'}</th>
                  <th className="num">Amount</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((x) => (
                  <tr
                    key={x.id}
                    data-selectable={can(kind, 'edit')}
                    tabIndex={can(kind, 'edit') ? 0 : undefined}
                    onClick={() => openEntry(x)}
                    onKeyDown={(e) =>
                      e.key === 'Enter' && e.target === e.currentTarget && openEntry(x)
                    }
                  >
                    <td className="hint">{shortDate(x.date)}</td>
                    <td>
                      <div className="strong">{x.description}</div>
                      {(party(x) || related(x)) && (
                        <div className="hint">
                          {[party(x), related(x)].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className="tag">{x.category}</span>
                    </td>
                    <td className="hide-sm">{x.method}</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      {(x.attachments ?? []).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          className="btn btn-link"
                          title={f.fileName}
                          aria-label={`View ${f.fileName}`}
                          onClick={() => view(x.id, f)}
                        >
                          📎 View
                        </button>
                      ))}
                    </td>
                    <td className={`num ${isIncome ? 'amount-in' : 'amount-out'}`}>
                      {money(x.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="hint" style={{ marginTop: 8 }}>
            Showing {filtered.length} of {list.length} entries
          </p>
        </div>

        {draft && (
          <form className="card" onSubmit={submit} noValidate>
            <h2>
              {typeof draft.id === 'number'
                ? `Edit ${isIncome ? 'income' : 'expense'}`
                : `Add ${isIncome ? 'income' : 'expense'}`}
            </h2>
            <Field label={isIncome ? 'Date received' : 'Date'}>
              {(id) => (
                <input
                  id={id}
                  className="input"
                  type="date"
                  value={draft.date}
                  onChange={(e) => patch({ date: e.target.value })}
                />
              )}
            </Field>
            <Field label="Description" error={errors.description}>
              {(id) => (
                <input
                  id={id}
                  className="input"
                  maxLength={300}
                  placeholder={
                    isIncome ? 'Reason or source of income' : 'What the business paid for'
                  }
                  value={draft.description}
                  onChange={(e) => patch({ description: e.target.value })}
                />
              )}
            </Field>
            <ChipGroup
              label="Category"
              options={CATEGORIES[kind]}
              value={draft.category}
              onChange={(value) => patch({ category: value })}
            />
            <Field label="Amount" error={errors.amount}>
              {(id) => (
                <input
                  id={id}
                  className="input"
                  type="number"
                  min={0}
                  step="0.01"
                  inputMode="decimal"
                  placeholder="R"
                  value={draft.amount}
                  onChange={(e) => patch({ amount: e.target.value })}
                />
              )}
            </Field>
            <ChipGroup
              label="Payment method"
              options={METHODS}
              value={draft.method}
              onChange={(method) => patch({ method })}
            />
            {isIncome ? (
              <>
                <Field label="Customer (optional)">
                  {(id) => (
                    <>
                      <input
                        id={id}
                        className="input"
                        list="money-customers"
                        maxLength={200}
                        value={draft.customerName ?? ''}
                        onChange={(e) =>
                          patch({
                            customerName: e.target.value,
                            customerId:
                              customers.find((c) => c.name === e.target.value)?.id ?? null,
                          })
                        }
                      />
                      <datalist id="money-customers">
                        {customers.map((c) => (
                          <option key={c.id} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </datalist>
                    </>
                  )}
                </Field>
                <Field label="Related sale / invoice (optional)">
                  {(id) => (
                    <select
                      id={id}
                      className="input"
                      value={relatedValue(draft)}
                      onChange={(e) => {
                        const [type, ref] = e.target.value.split(':')
                        patch({
                          saleId: type === 'sale' ? Number(ref) : null,
                          invoiceId: type === 'invoice' ? Number(ref) : null,
                        })
                      }}
                    >
                      <option value="">None</option>
                      {/* Keeps the link when this role cannot see the linked record. */}
                      {draft.saleId && !sales.some((s) => s.id === draft.saleId) && (
                        <option value={`sale:${draft.saleId}`}>Sale #{draft.saleId}</option>
                      )}
                      {draft.invoiceId && !invoices.some((q) => q.id === draft.invoiceId) && (
                        <option value={`invoice:${draft.invoiceId}`}>
                          Invoice #{draft.invoiceId}
                        </option>
                      )}
                      {sales.length > 0 && (
                        <optgroup label="Sales">
                          {sales.map((s) => (
                            <option key={s.id} value={`sale:${s.id}`}>
                              Sale #{s.id} – {s.customerName} – {money(s.total)}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {invoices.length > 0 && (
                        <optgroup label="Invoices">
                          {invoices.map((q) => (
                            <option key={q.id} value={`invoice:${q.id}`}>
                              Invoice #{q.id} – {q.customerName} – {money(q.total)}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  )}
                </Field>
              </>
            ) : (
              <Field label="Supplier / recipient (optional)">
                {(id) => (
                  <input
                    id={id}
                    className="input"
                    maxLength={200}
                    placeholder="Person or business paid"
                    value={draft.supplier ?? ''}
                    onChange={(e) => patch({ supplier: e.target.value })}
                  />
                )}
              </Field>
            )}
            <Field
              label={isIncome ? 'Attachment (optional)' : 'Receipt / attachment (optional)'}
              hint="Photo or PDF, up to 5 MB each"
              error={errors.attachments}
            >
              {(id) => (
                <input
                  id={id}
                  className="input"
                  type="file"
                  accept={ACCEPT}
                  multiple
                  onChange={addFiles}
                />
              )}
            </Field>
            {attaching && <Spinner label="Adding files…" />}
            {draft.attachments.length > 0 && (
              <ul className="file-list" aria-label="Attached files">
                {draft.attachments.map((f) => (
                  <li key={f.key ?? f.id}>
                    <span className="file-name">
                      {f.fileName}{' '}
                      <span className="hint">
                        {fileSize(f.size)}
                        {f.file ? ' · not saved yet' : ''}
                      </span>
                    </span>
                    <button
                      type="button"
                      className="btn btn-link"
                      onClick={() => view(draft.id, f)}
                    >
                      View
                    </button>
                    <button type="button" className="btn btn-link" onClick={() => removeFile(f)}>
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Field label={isIncome ? 'Reference / notes (optional)' : 'Notes (optional)'}>
              {(id) => (
                <textarea
                  id={id}
                  className="input"
                  maxLength={1000}
                  value={(isIncome ? draft.reference : draft.notes) ?? ''}
                  onChange={(e) => patch({ [isIncome ? 'reference' : 'notes']: e.target.value })}
                />
              )}
            </Field>
            <div className="row">
              <BusyButton
                type="submit"
                className={`btn ${isIncome ? 'btn-green' : 'btn-orange'}`}
                busy={busy === 'save'}
                busyText="Saving…"
                disabled={!!busy || attaching}
              >
                {isIncome ? 'Save income' : 'Save expense'}
              </BusyButton>
              <button
                className="btn btn-link"
                type="button"
                disabled={!!busy}
                onClick={() => setDraft(null)}
              >
                Cancel
              </button>
              {typeof draft.id === 'number' && can(kind, 'delete') && (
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
            {loadingHistory && <Spinner label="Loading history…" />}
            {history.length > 0 && (
              <div className="history">
                <h3>Activity history</h3>
                <ul className="hint">
                  {history.map((h, i) => (
                    <li key={i}>
                      {h.action} by {h.userName || 'unknown'}, {dateTime(h.at)}
                      {h.details ? ` (${h.details})` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </form>
        )}
      </div>
      {viewing && <AttachmentViewer {...viewing} onClose={closeViewer} />}
    </div>
  )
}
