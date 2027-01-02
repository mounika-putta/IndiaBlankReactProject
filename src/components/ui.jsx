import { useId, useState } from 'react'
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
export function Field({ label, hint, error, required, optional, children }) {
  const id = useId()
  const errorId = `${id}-error`
  return (
    <div className="field">
      <div className="field-label">
        <label htmlFor={id}>{label}</label>
        {required && (
          <span className="req" aria-hidden="true">
            *
          </span>
        )}
        {optional && <span className="optional">Optional</span>}
      </div>
      {children(id, error ? { 'aria-invalid': true, 'aria-describedby': errorId } : {})}
      {hint && !error && <span className="hint">{hint}</span>}
      {error && (
        <span className="error" role="alert" id={errorId}>
          {error}
        </span>
      )}
    </div>
  )
}
export function Spinner({ label }) {
  return (
    <output className="loading">
      <span className="spinner" aria-hidden="true" />
      {label}
    </output>
  )
}
/**
 * A button that shows a spinner and cannot be pressed again while its action is running: either while
 * `busy` is set, or until the promise returned by `onClick` settles. Icon buttons need no `busyText`.
 */
export function BusyButton({
  busy,
  busyText,
  className = 'btn',
  disabled,
  onClick,
  children,
  ...props
}) {
  const [pending, setPending] = useState(false)
  const working = Boolean(busy || pending)
  const click =
    onClick &&
    ((e) => {
      const result = onClick(e)
      if (!result?.then) return
      setPending(true)
      const done = () => setPending(false)
      result.then(done, done)
    })
  return (
    <button
      {...props}
      className={className}
      onClick={click}
      disabled={working || disabled}
      aria-busy={working}
    >
      {working && <span className="spinner" aria-hidden="true" />}
      {working ? busyText : children}
    </button>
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
