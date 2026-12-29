import { money } from '@/lib/format'

/** Grouped bars: income (green) vs expenses (orange). Labels are text, not colour only. */
export function MoneyBars({ data }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.expenses]))
  return (
    <div>
      <figure
        className="bars"
        style={{ margin: 0 }}
        aria-label="Income versus expenses by month"
      >
        {data.map((d) => (
          <div
            className="bar-group"
            key={d.label}
            title={`${d.label}: in ${money(d.income)}, out ${money(d.expenses)}`}
          >
            <div className="bar-pair">
              <div className="bar bar-in" style={{ height: `${(d.income / max) * 100}%` }} />
              <div className="bar bar-out" style={{ height: `${(d.expenses / max) * 100}%` }} />
            </div>
            <span className="hint">{d.label}</span>
          </div>
        ))}
      </figure>
      <div className="legend">
        <span>
          <i className="dot dot-in" /> Income
        </span>
        <span>
          <i className="dot dot-out" /> Expenses
        </span>
      </div>
    </div>
  )
}

/** Horizontal category bars with amounts. */
export function CategoryBars({ rows, tone = 'in', empty = 'Nothing recorded for this period.' }) {
  if (rows.length === 0) return <p className="hint">{empty}</p>
  const max = Math.max(...rows.map((r) => r[1]))
  return (
    <div className="hbars">
      {rows.map(([label, value]) => (
        <div className="hbar" key={label}>
          <span>{label}</span>
          <div className="hbar-track">
            <div
              className={`hbar-fill hbar-${tone}`}
              style={{ width: `${(value / max) * 100}%` }}
            />
          </div>
          <strong>{money(value)}</strong>
        </div>
      ))}
    </div>
  )
}
