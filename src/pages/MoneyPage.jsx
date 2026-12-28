import { useMemo, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { ChipGroup, EmptyState, Field, PeriodChips, StatCard } from '@/components/ui'
import usePermissions from '@/hooks/usePermissions'
import { money, shortDate, todayIso, uid } from '@/lib/format'
import { PERIODS, downloadCsv, inPeriod, sum } from '@/lib/period'
import { removeExpense, saveExpense } from '@/store/slices/expenseSlice'
import { removeIncome, saveIncome } from '@/store/slices/incomeSlice'

const METHODS = ['Cash', 'EFT', 'Card', 'Other']
const CATEGORIES = {
  income: ['Sales', 'Services', 'Delivery', 'Other'],
  expenses: ['Stock', 'Rent', 'Transport', 'Packaging', 'Utilities', 'Marketing', 'Wages', 'Other'],
}

const blank = (kind) => ({
  id: uid(),
  date: todayIso(),
  description: '',
  amount: '',
  category: kind === 'income' ? 'Sales' : 'Stock',
  method: 'Cash',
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
  const [draft, setDraft] = useState(() =>
    window.location.hash.includes('new=1') && can(kind, 'add') ? blank(kind) : null,
  )
  const [errors, setErrors] = useState({})

  const isIncome = kind === 'income'
  const list = isIncome ? income : expenses
  const filtered = useMemo(
    () =>
      list
        .filter((x) => inPeriod(x.date, period) && (category === 'All' || x.category === category))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [list, period, category],
  )
  const totalIn = sum(income.filter((x) => inPeriod(x.date, period)))
  const totalOut = sum(expenses.filter((x) => inPeriod(x.date, period)))

  const patch = (p) => setDraft((d) => ({ ...d, ...p }))
  const submit = (e) => {
    e.preventDefault()
    const next = {}
    if (!(Number(draft.amount) > 0)) next.amount = 'Enter an amount greater than 0.'
    if (!draft.description.trim())
      next.description = isIncome ? 'Say where the money came from.' : 'Say what it was for.'
    setErrors(next)
    if (Object.keys(next).length) return
    const item = { ...draft, amount: Number(draft.amount), description: draft.description.trim() }
    const editing = typeof draft.id === 'number'
    dispatch(
      (isIncome ? saveIncome : saveExpense)({
        item,
        message: editing ? 'Changes saved' : isIncome ? 'Money in saved' : 'Expense saved',
      }),
    )
      .unwrap()
      .then(() => setDraft(null))
      .catch(() => {}) // the error toast is shown by the ui slice
  }

  const openEntry = (x) => {
    if (!can(kind, 'edit')) return
    setErrors({})
    setDraft({ ...x, amount: String(x.amount) })
  }

  const remove = () => {
    if (!window.confirm('Delete this entry?')) return
    dispatch((isIncome ? removeIncome : removeExpense)({ id: draft.id, message: 'Entry deleted' }))
      .unwrap()
      .then(() => setDraft(null))
      .catch(() => {})
  }

  const download = () =>
    downloadCsv(`income-expense-summary-${period.replace(' ', '-').toLowerCase()}.csv`, [
      ['Type', 'Date', 'Description', 'Category', 'Method', 'Amount'],
      ...income
        .filter((x) => inPeriod(x.date, period))
        .map((x) => ['Income', x.date, x.description, x.category, x.method, x.amount]),
      ...expenses
        .filter((x) => inPeriod(x.date, period))
        .map((x) => ['Expense', x.date, x.description, x.category, x.method, x.amount]),
      [],
      ['Total income', '', '', '', '', totalIn],
      ['Total expenses', '', '', '', '', totalOut],
      ['Income less expenses', '', '', '', '', totalIn - totalOut],
    ])

  return (
    <div className="stack">
      <div className="row-between" style={{ flexWrap: 'wrap' }}>
        <div className="tabs">
          <a href="#/income" aria-current={isIncome ? 'page' : undefined}>
            Income
          </a>
          <a href="#/expenses" aria-current={!isIncome ? 'page' : undefined}>
            Expenses
          </a>
        </div>
        <div className="row">
          <button className="btn btn-ghost" onClick={download}>
            Download summary
          </button>
          {can(kind, 'add') && (
            <button
              className={`btn ${isIncome ? 'btn-green' : 'btn-orange'}`}
              onClick={() => setDraft(blank(kind))}
            >
              {isIncome ? '+ Money in' : '+ Expense'}
            </button>
          )}
        </div>
      </div>

      <PeriodChips value={period} onChange={setPeriod} options={PERIODS} />
      <div className="stat-row">
        <StatCard tone="green" label="Total income" value={money(totalIn)} />
        <StatCard tone="orange" label="Total expenses" value={money(totalOut)} />
        <StatCard
          label="Income less expenses"
          value={money(totalIn - totalOut)}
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
          {filtered.length === 0 ? (
            <EmptyState
              title={isIncome ? 'No money in for this period' : 'No expenses for this period'}
              text="You can record this without any sales, products or invoices."
              action={
                can(kind, 'add') && (
                  <button className="btn" onClick={() => setDraft(blank(kind))}>
                    {isIncome ? '+ Add money in' : '+ Add expense'}
                  </button>
                )
              }
            />
          ) : (
            <table className="table responsive">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Category</th>
                  <th>Method</th>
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
                    onKeyDown={(e) => e.key === 'Enter' && openEntry(x)}
                  >
                    <td className="hint">{shortDate(x.date)}</td>
                    <td className="strong">{x.description}</td>
                    <td>
                      <span className="tag">{x.category}</span>
                    </td>
                    <td className="hide-sm">{x.method}</td>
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
                ? 'Edit entry'
                : isIncome
                  ? 'Add money in'
                  : 'Add expense'}
            </h2>
            <Field label="Amount" error={errors.amount}>
              {(id) => (
                <input
                  id={id}
                  className="input"
                  type="number"
                  min={0}
                  inputMode="decimal"
                  placeholder="R"
                  value={draft.amount}
                  onChange={(e) => patch({ amount: e.target.value })}
                />
              )}
            </Field>
            <Field
              label={isIncome ? 'Where did it come from?' : 'What was it for?'}
              error={errors.description}
            >
              {(id) => (
                <input
                  id={id}
                  className="input"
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
            <ChipGroup
              label={isIncome ? 'How were you paid?' : 'How did you pay?'}
              options={METHODS}
              value={draft.method}
              onChange={(method) => patch({ method })}
            />
            <Field label="Date">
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
            {isIncome ? (
              <Field label="Customer (optional)">
                {(id) => (
                  <>
                    <input
                      id={id}
                      className="input"
                      list="money-customers"
                      value={draft.customerName ?? ''}
                      onChange={(e) => patch({ customerName: e.target.value })}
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
            ) : null}
            <div className="row">
              <button className={`btn ${isIncome ? 'btn-green' : 'btn-orange'}`} type="submit">
                {isIncome ? 'Save money in' : 'Save expense'}
              </button>
              <button className="btn btn-link" type="button" onClick={() => setDraft(null)}>
                Cancel
              </button>
              {typeof draft.id === 'number' && can(kind, 'delete') && (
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
        )}
      </div>
    </div>
  )
}
