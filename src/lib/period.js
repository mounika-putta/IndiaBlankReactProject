import { todayIso } from '@/lib/format'

export const PERIODS = ['This month', 'Last month', 'All time']

const shiftMonth = (ym, by) => {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + by, 1))
  return d.toISOString().slice(0, 7)
}

export const inPeriod = (iso, period) => {
  const now = todayIso().slice(0, 7)
  if (period === 'All time') return true
  return iso.slice(0, 7) === (period === 'This month' ? now : shiftMonth(now, -1))
}

export const sum = (list, pick = (x) => x.amount) => list.reduce((n, x) => n + pick(x), 0)

/** Last `count` months as [{key, label}], oldest first. */
export const lastMonths = (count) => {
  const now = todayIso().slice(0, 7)
  return Array.from({ length: count }, (_, i) => {
    const key = shiftMonth(now, i - (count - 1))
    return { key, label: new Date(`${key}-01`).toLocaleDateString('en-ZA', { month: 'short' }) }
  })
}

export const groupBy = (list, key) =>
  Object.entries(
    list.reduce((acc, x) => ({ ...acc, [x[key]]: (acc[x[key]] ?? 0) + x.amount }), {}),
  ).sort((a, b) => b[1] - a[1])

export const downloadCsv = (filename, rows) => {
  const csv = rows
    .map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
