import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { CategoryBars } from '@/components/Charts'
import { EmptyState, PeriodChips, Spinner, StatCard } from '@/components/ui'
import usePermissions from '@/hooks/usePermissions'
import { money, shortDate } from '@/lib/format'
import { PERIODS, groupBy, inPeriod, sum } from '@/lib/period'
import { fetchCustomers } from '@/store/slices/customerSlice'
import { fetchExpenses } from '@/store/slices/expenseSlice'
import { fetchIncome } from '@/store/slices/incomeSlice'
import { fetchProducts } from '@/store/slices/productSlice'
import { fetchSales } from '@/store/slices/saleSlice'

/** The lists this report is built from; a role only loads the ones it may view. */
const SOURCES = {
  sales: fetchSales,
  income: fetchIncome,
  expenses: fetchExpenses,
  customers: fetchCustomers,
  products: fetchProducts,
}

export default function ReportsPage() {
  const [period, setPeriod] = useState('This month')
  const [customerId, setCustomerId] = useState('')
  const sales = useSelector((s) => s.sales.items).filter(
    (s) => !s.draft && inPeriod(s.date, period),
  )
  const income = useSelector((s) => s.income.items).filter((i) => inPeriod(i.date, period))
  const expenses = useSelector((s) => s.expenses.items).filter((e) => inPeriod(e.date, period))
  const customers = useSelector((s) => s.customers.items)
  const products = useSelector((s) => s.products.items)
  const allSales = useSelector((s) => s.sales.items)
  const settings = useSelector((s) => s.settings)
  const dispatch = useDispatch()
  const { can } = usePermissions()
  const state = useSelector((s) => s)
  const sources = Object.keys(SOURCES).filter((key) => can(key, 'view'))
  const loading = sources.some(
    (key) => ['idle', 'loading'].includes(state[key].status) && state[key].items.length === 0,
  )
  const failed = sources.filter(
    (key) => state[key].status === 'failed' && state[key].items.length === 0,
  )
  const history = allSales.filter((s) => String(s.customerId) === customerId)
  const byChannel = groupBy(
    sales.map((s) => ({ channel: s.channel ?? 'Not set', amount: s.total })),
    'channel',
  )

  if (loading) return <Spinner label="Loading reports…" />
  if (failed.length > 0)
    return (
      <div className="card">
        <EmptyState
          title="Reports could not be loaded"
          text="Check your connection and try again."
          action={
            <button className="btn" onClick={() => failed.forEach((k) => dispatch(SOURCES[k]()))}>
              Try again
            </button>
          }
        />
      </div>
    )

  return (
    <div className="stack">
      <PeriodChips value={period} onChange={setPeriod} options={PERIODS} />
      <div className="stat-row">
        <StatCard
          label="Sales"
          value={money(sum(sales, (s) => s.total))}
          note={`${sales.length} sales`}
        />
        <StatCard tone="green" label="Income" value={money(sum(income))} />
        <StatCard tone="orange" label="Expenses" value={money(sum(expenses))} />
        <StatCard
          label="Income less expenses"
          value={money(sum(income) - sum(expenses))}
          note="Recorded entries only"
        />
      </div>
      <div className="two-col" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <div className="card">
          <h2>Income by category</h2>
          <CategoryBars rows={groupBy(income, 'category')} />
        </div>
        <div className="card">
          <h2>Expenses by category</h2>
          <CategoryBars rows={groupBy(expenses, 'category')} tone="out" />
        </div>
        <div className="card">
          <h2>Sales by channel</h2>
          <CategoryBars rows={byChannel} empty="No sales for this period." />
        </div>
        {settings.stockCounting && (
          <div className="card">
            <h2>Stock on hand</h2>
            <table className="table">
              <tbody>
                {products
                  .filter((p) => p.trackStock)
                  .map((p) => (
                    <tr key={p.id}>
                      <td>{p.name}</td>
                      <td className="num strong">{p.stock ?? 0}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <div className="card">
        <h2>Customer transaction history</h2>
        <div className="field" style={{ maxWidth: 320 }}>
          <label htmlFor="rep-customer">Customer</label>
          <select
            id="rep-customer"
            className="input"
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
          >
            <option value="">Choose a customer…</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        {customerId && history.length === 0 && (
          <p className="hint">No sales recorded for this customer yet.</p>
        )}
        {history.length > 0 && (
          <table className="table">
            <tbody>
              {history.map((s) => (
                <tr key={s.id}>
                  <td className="hint">{shortDate(s.date)}</td>
                  <td>{s.lines.map((l) => l.description).join(', ')}</td>
                  <td>{s.payment}</td>
                  <td className="num strong">{money(s.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
