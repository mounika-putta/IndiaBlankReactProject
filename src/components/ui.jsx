import { useId } from 'react'
/** Tap-able chips instead of long drop-downs (BRS 17.1). */
export function ChipGroup({ label, options, value, onChange }) {
  return (
    <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
      <legend className="label" style={{ padding: 0, marginBottom: 6 }}>
        {label}
      </legend>
      <div className="chips">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            className="chip"
            aria-pressed={value === o}
            onClick={() => onChange(o)}
          >
            {o}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
export function Field({ label, hint, error, children }) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children(id)}
      {hint && !error && <span className="hint">{hint}</span>}
      {error && (
        <span className="error" role="alert">
          {error}
        </span>
      )}
    </div>
  )
}
export function EmptyState({ title, text, action }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  )
}
export function Toast({ message, tone = 'success' }) {
  return message ? (
    <output className={tone === 'error' ? 'toast toast-error' : 'toast'}>{message}</output>
  ) : null
}

export function StatCard({ label, value, note, tone = '' }) {
  return (
    <div className={`stat ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {note && <span>{note}</span>}
    </div>
  )
}

export function PeriodChips({ value, onChange, options }) {
  return (
    <fieldset className="chips" style={{ border: 0, padding: 0, margin: 0 }} aria-label="Period">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          className="chip"
          aria-pressed={value === o}
          onClick={() => onChange(o)}
        >
          {o}
        </button>
      ))}
    </fieldset>
  )
}
