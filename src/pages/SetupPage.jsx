import { navigate } from '@/lib/router'
const STEPS = [
  {
    title: 'Business details',
    text: 'Name, logo, address, VAT number',
    cta: 'Add details',
    to: '/settings',
  },
  { title: 'Invite your team', text: 'Add staff and give them roles', cta: 'Invite', to: '/team' },
  {
    title: 'Add products',
    text: 'Only if you keep a product list',
    cta: 'Add products',
    to: '/products',
  },
  { title: 'Track stock', text: 'Only for products you count', cta: 'Turn on', to: '/products' },
]
/** Optional first-run checklist: every step can be skipped (BRS 17.4). */
export default function SetupPage({ name }) {
  return (
    <div className="setup">
      <h1>Welcome, {name.split(' ')[0]}! Let’s get you started</h1>
      <p className="sub">Everything below is optional. You can skip any step and do it later.</p>
      <div className="setup-grid">
        {STEPS.map((s, i) => (
          <div className="card" key={s.title}>
            <div className="row" style={{ alignItems: 'flex-start' }}>
              <span className="step-num">{i + 1}</span>
              <div>
                <h2 style={{ marginBottom: 2 }}>{s.title}</h2>
                <p className="hint">{s.text}</p>
                <div className="row" style={{ marginTop: 8 }}>
                  <button className="btn btn-soft" onClick={() => navigate(s.to)}>
                    {s.cta}
                  </button>
                  <button className="btn btn-link" onClick={() => navigate('/sales')}>
                    Skip for now
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="card row-between">
        <div>
          <h2 style={{ marginBottom: 2 }}>Just want to start selling?</h2>
          <p className="hint">
            Go straight to your dashboard and record your first sale, income or expense.
          </p>
        </div>
        <button className="btn btn-green" onClick={() => navigate('/dashboard')}>
          Go to dashboard →
        </button>
      </div>
      <p className="tip">Tip: Selling services? You can skip products and stock completely.</p>
    </div>
  )
}
