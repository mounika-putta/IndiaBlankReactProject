import { useSelector } from 'react-redux'

import { MoneyBars } from '@/components/Charts'
import { EmptyState, PeriodChips, StatCard } from '@/components/ui'
import usePermissions from '@/hooks/usePermissions'
import { money, shortDate } from '@/lib/format'
import { inPeriod, lastMonths, sum } from '@/lib/period'
import { useState } from 'react'

const PERIODS = ['This month', 'Last month', 'All time']
const LOW_STOCK = 5

export default function DashboardPage() {
  const [period, setPeriod] = useState('This month')
  const { can } = usePermissions()
  const sales = useSelector((s) => s.sales.items).filter((s) => !s.draft)
  const income = useSelector((s) => s.income.items)
  const expenses = useSelector((s) => s.expenses.items)
  const products = useSelector((s) => s.products.items)
  const quotes = useSelector((s) => s.quotes.items)
  const settings = useSelector((s) => s.settings)

  const pSales = sales.filter((s) => inPeriod(s.date, period))
  const pIn = sum(income.filter((i) => inPeriod(i.date, period)))
  const pOut = sum(expenses.filter((e) => inPeriod(e.date, period)))
  const unpaid = sales.filter((s) => s.payment !== 'Paid')
  const lowStock = settings.stockCounting
    ? products.filter((p) => p.trackStock && (p.stock ?? 0) <= LOW_STOCK)
    : []
  const waiting = quotes.filter((q) => q.type === 'Quote' && q.status === 'Sent')

  const months = lastMonths(6).map((m) => ({
    label: m.label,
    income: sum(income.filter((i) => i.date.startsWith(m.key))),
    expenses: sum(expenses.filter((e) => e.date.startsWith(m.key))),
  }))

  const recent = [
    ...sales.map((s) => ({
      id: s.id,
      date: s.date,
      kind: 'Sale',
      text: `${s.customerName} – ${s.lines[0]?.description ?? ''}`,
      amount: s.total,
      note: s.payment,
      tone: s.payment === 'Paid' ? 'green' : 'orange',
    })),
    ...income.map((i) => ({
      id: i.id,
      date: i.date,
      kind: 'Income',
      text: i.description,
      amount: i.amount,
      note: i.method,
      tone: 'green',
    })),
    ...expenses.map((e) => ({
      id: e.id,
      date: e.date,
      kind: 'Expense',
      text: e.description,
      amount: e.amount,
      note: e.method,
      tone: 'orange',
    })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6)

  const hasData = sales.length + income.length + expenses.length > 0
  const attention = []
  if (unpaid.length)
    attention.push([
      'orange',
      `${unpaid.length} unpaid sale${unpaid.length > 1 ? 's' : ''}`,
      `${money(sum(unpaid, (s) => s.total))} outstanding`,
    ])
  if (lowStock.length)
    attention.push([
      'red',
      `${lowStock.length} item${lowStock.length > 1 ? 's' : ''} low in stock`,
      lowStock.map((p) => p.name).join(', '),
    ])
  if (waiting.length)
    attention.push([
      'blue',
      `${waiting.length} quote${waiting.length > 1 ? 's' : ''} waiting`,
      waiting.map((q) => `${q.customerName} – ${money(q.total)}`).join(', '),
    ])

  return (
    <div className="stack">
      {/* One-tap quick actions (BR-18): shown here on mobile, in the top bar on desktop. */}
      <div className="quick">
        {can('sales', 'add') && (
          <a className="btn btn-green full" href="#/sales/new">
            + Add sale
          </a>
        )}
        {can('income', 'add') && (
          <a className="btn btn-ghost" style={{ color: 'var(--green)' }} href="#/income?new=1">
            + Money in
          </a>
        )}
        {can('expenses', 'add') && (
          <a className="btn btn-ghost" style={{ color: 'var(--orange)' }} href="#/expenses?new=1">
            + Expense
          </a>
        )}
      </div>

      {!hasData ? (
        <div className="card">
          <EmptyState
            title="Welcome! Nothing recorded yet"
            text="Record your first sale, money in or expense and your numbers will appear here."
            action={
              <a className="btn btn-green" href="#/sales/new">
                + Add your first sale
              </a>
            }
          />
        </div>
      ) : (
        <>
          <PeriodChips value={period} onChange={setPeriod} options={PERIODS} />
          <div className="stat-row">
            <StatCard
              label="Sales"
              value={money(sum(pSales, (s) => s.total))}
              note={`${pSales.length} sales`}
            />
            {can('income') && (
              <StatCard tone="green" label="Money in" value={money(pIn)} note="Income received" />
            )}
            {can('expenses') && (
              <StatCard
                tone="orange"
                label="Money out"
                value={money(pOut)}
                note="Expenses recorded"
              />
            )}
            {can('income') && can('expenses') && (
              <StatCard
                label="Income less expenses"
                value={money(pIn - pOut)}
                note="Recorded entries only"
              />
            )}
          </div>
          <div className="two-col">
            {can('income') && can('expenses') && (
              <div className="card">
                <h2>Money in vs money out</h2>
                <MoneyBars data={months} />
              </div>
            )}
            <div className="card">
              <h2>Needs attention</h2>
              {attention.length === 0 && (
                <p className="hint">All good – nothing needs your attention.</p>
              )}
              {attention.map(([tone, title, text]) => (
                <div key={title} className={`attention ${tone}`}>
                  <strong>{title}</strong>
                  <span>{text}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="card">
            <h2>Recent activity</h2>
            <table className="table">
              <tbody>
                {recent.map((r) => (
                  <tr key={`${r.kind}${r.id}`}>
                    <td className="hint">{shortDate(r.date)}</td>
                    <td>
                      <span className={`badge badge-${r.tone}`}>{r.kind}</span>
                    </td>
                    <td>{r.text}</td>
                    <td className="num strong">{money(r.amount)}</td>
                    <td className={r.tone === 'green' ? 'amount-in' : 'amount-out'}>{r.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
