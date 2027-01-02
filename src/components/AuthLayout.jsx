export default function AuthLayout({ footnote, wide, children }) {
  return (
    <div className={wide ? 'auth auth-wide' : 'auth'}>
      <section className="auth-brand">
        <div className="brand-head">
          <img
            className="brand-logo"
            src="/ITSALOGO.png"
            alt="ITSA - Innovative Technology South Africa"
          />
          <div className="logo">SMME Manager</div>
        </div>
        <div>
          <h1>Run your business from one simple place.</h1>
          <ul>
            <li>Record sales from WhatsApp, calls or walk-ins</li>
            <li>Track income and expenses</li>
            <li>Quotes &amp; invoices only when you need them</li>
          </ul>
        </div>
        <small>{footnote}</small>
      </section>
      <section className="auth-panel">
        <div className="auth-card card">{children}</div>
      </section>
    </div>
  )
}
