import { useState } from 'react'
import usePermissions from '@/hooks/usePermissions'
import { useDispatch, useSelector } from 'react-redux'
import { logoutUser } from '@/store/slices/authSlice'
import { navigate } from '@/lib/router'
import { initials } from '@/lib/format'
const NAV = [
  { path: '/dashboard', label: 'Dashboard', icon: 'D' },
  { path: '/sales', label: 'Sales', icon: 'S' },
  { path: '/customers', label: 'Customers', icon: 'C' },
  { path: '/quotes', label: 'Quotes & Invoices', icon: 'Q', module: 'quotes', also: '/invoices' },
  { path: '/income', label: 'Income', icon: 'I' },
  { path: '/expenses', label: 'Expenses', icon: 'E' },
  { path: '/products', label: 'Products & Stock', icon: 'P', module: 'productList' },
  { path: '/reports', label: 'Reports', icon: 'R' },
  { path: '/team', label: 'Team & Roles', icon: 'T' },
]
const SidebarMark = ({ logo }) =>
  logo ? (
    <img className="logo-mark" src={logo} alt="Business logo" />
  ) : (
    <span className="logo-mark">S</span>
  )
export default function AppShell({ route, title, action, children }) {
  const dispatch = useDispatch()
  const userName = useSelector((s) => s.auth.user?.name ?? '')
  const settings = useSelector((s) => s.settings)
  const onSignOut = () => dispatch(logoutUser()).then(() => navigate('/login'))
  // Modules switched off are hidden from navigation (BR-17).
  const { can } = usePermissions()
  // Hide switched-off modules (BR-17) and sections the role cannot open (BR-20).
  const items = NAV.filter((i) => {
    if (i.module === 'productList' && !settings.productList) return false
    if (i.module === 'quotes' && !settings.quotesModule) return false
    return can(i.path.slice(1))
  })
  const current = (p) => (route === p || route.startsWith(`${p}/`) ? 'page' : undefined)
  const isCurrent = (i) => current(i.path) ?? (i.also ? current(i.also) : undefined)
  // Phones have no sidebar, so the ☰ button opens the full menu (BRS 17.3 and 17.11).
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="logo">
          <SidebarMark logo={settings.business?.logo} />
          <span>
            SMME Manager
            <span className="biz-sub">{settings.business?.name || `${userName}’s workspace`}</span>
          </span>
        </div>
        <nav className="nav" aria-label="Main">
          {items.map((i) => (
            <a key={i.path} href={`#${i.path}`} aria-current={isCurrent(i)}>
              <span className="nav-ico" aria-hidden="true">
                {i.icon}
              </span>
              {i.label}
            </a>
          ))}
        </nav>
        <div className="nav-foot">
          <a href="#/settings">Settings</a>
          <a
            href="#/login"
            onClick={(e) => {
              e.preventDefault()
              onSignOut()
            }}
          >
            Sign out
          </a>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <button
            className="menu-btn"
            type="button"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            ☰
          </button>
          <h1>{title}</h1>
          <div className="topbar-right">
            <input
              className="input search"
              type="search"
              placeholder="Search customers, sales…"
              aria-label="Search"
            />
            {action && (
              <a className="btn btn-desktop" href={`#${action.to}`}>
                {action.label}
              </a>
            )}
            <button className="avatar" onClick={() => navigate('/settings')} aria-label="Account">
              {initials(userName)}
            </button>
          </div>
        </header>
        {children}
      </main>

      {menuOpen && (
        <div className="drawer-backdrop" onClick={closeMenu} role="presentation">
          <nav
            className="drawer"
            aria-label="Menu"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="logo">
              <SidebarMark logo={settings.business?.logo} />
              <span>
                SMME Manager
                <span className="biz-sub">
                  {settings.business?.name || `${userName}’s workspace`}
                </span>
              </span>
            </div>
            {items.map((i) => (
              <a key={i.path} href={`#${i.path}`} aria-current={isCurrent(i)} onClick={closeMenu}>
                <span className="nav-ico" aria-hidden="true">
                  {i.icon}
                </span>
                {i.label}
              </a>
            ))}
            <a href="#/settings" onClick={closeMenu}>
              Settings & help
            </a>
            <a
              href="#/login"
              onClick={(e) => {
                e.preventDefault()
                closeMenu()
                onSignOut()
              }}
            >
              Sign out
            </a>
          </nav>
        </div>
      )}

      <nav className="bottom-tabs" aria-label="Mobile">
        <a href="#/dashboard" aria-current={current('/dashboard')}>
          Home
        </a>
        <a href="#/sales" aria-current={current('/sales')}>
          Sales
        </a>
        {settings.productList ? (
          <a href="#/products" aria-current={current('/products')}>
            Products
          </a>
        ) : (
          <a href="#/income" aria-current={current('/income')}>
            Money
          </a>
        )}
        <a href="#/customers" aria-current={current('/customers')}>
          Customers
        </a>
      </nav>
      <a
        className="fab"
        href={action?.to ? `#${action.to}` : '#/sales/new'}
        aria-label={action?.label ?? 'Add sale'}
      >
        +
      </a>
    </div>
  )
}
