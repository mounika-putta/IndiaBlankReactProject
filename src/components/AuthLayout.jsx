export default function AuthLayout({ footnote, children }) {
  return (
    <div className="auth">
      <section className="auth-brand">
        <div className="logo">
          <span className="logo-mark">S</span> SMME Manager
        </div>
        <div>
          <h1>Run your business from one simple place.</h1>
          <ul>
            <li>Record sales from WhatsApp, calls or walk-ins</li>
            <li>Track money in and money out</li>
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
