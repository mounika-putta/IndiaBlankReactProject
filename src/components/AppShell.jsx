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
  {
    path: '/categories',
    label: 'Categories',
    icon: 'G',
    module: 'productList',
    section: 'products', // shares the Products permissions
  },
  { path: '/reports', label: 'Reports', icon: 'R' },
  { path: '/team', label: 'Team & Roles', icon: 'T' },
  { path: '/tenant-registration', label: 'Tenant Registration', icon: 'N', platformOnly: true },
  { path: '/tenants', label: 'All Businesses', icon: 'B', platformOnly: true },
  {
    // Dropdown: roles and the people who hold them (Owner only; the API enforces the same rule).
    key: 'user-management',
    label: 'User Management',
    icon: 'U',
    ownerOnly: true,
    children: [
      { path: '/roles', label: 'Roles' },
      { path: '/users', label: 'Users' },
    ],
  },
]
const SidebarMark = ({ logo }) =>
  logo ? (
    <img className="logo-mark" src={logo} alt="Business logo" />
  ) : (
    <img className="logo-mark" src="/itsa-mark.png" alt="ITSA logo" />
  )
export default function AppShell({ route, title, action, children }) {
  const dispatch = useDispatch()
  const userName = useSelector((s) => s.auth.user?.name ?? '')
  const settings = useSelector((s) => s.settings)
  const onSignOut = () => dispatch(logoutUser()).then(() => navigate('/login', { replace: true }))
  // Modules switched off are hidden from navigation (BR-17).
  const { can, isOwner, isPlatformOwner } = usePermissions()
  // Hide switched-off modules (BR-17) and sections the role cannot open (BR-20).
  const items = NAV.filter((i) => {
    // The platform Owner has no business of their own, so gets only the platform screens.
    if (isPlatformOwner) return Boolean(i.platformOnly)
    if (i.platformOnly) return false
    if (i.module === 'productList' && !settings.productList) return false
    if (i.module === 'quotes' && !settings.quotesModule) return false
    if (i.ownerOnly) return isOwner // User Management is for the Owner only
    return can(i.section ?? i.path.slice(1))
  })
  const current = (p) => (route === p || route.startsWith(`${p}/`) ? 'page' : undefined)
  const isCurrent = (i) => current(i.path) ?? (i.also ? current(i.also) : undefined)
  // Phones have no sidebar, so the ☰ button opens the full menu (BRS 17.3 and 17.11).
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)
  // The User Management dropdown opens by itself on its own pages, and can be toggled by hand.
  const [groupToggled, setGroupToggled] = useState(null)
  const childActive = (g) => g.children.some((c) => current(c.path))

  /** The menu entries, shared by the sidebar and the phone menu. */
  const renderItems = (onNavigate) =>
    items.map((i) => {
      if (!i.children) {
        return (
          <a key={i.path} href={i.path} aria-current={isCurrent(i)} onClick={onNavigate}>
            <span className="nav-ico" aria-hidden="true">
              {i.icon}
            </span>
            {i.label}
          </a>
        )
      }
      const open = groupToggled ?? childActive(i)
      return (
        <div key={i.key} className="nav-group">
          <button
            type="button"
            className="nav-group-btn"
            aria-expanded={open}
            aria-controls={`sub-${i.key}`}
            data-active={childActive(i) || undefined}
            onClick={() => setGroupToggled(!open)}
          >
            <span className="nav-ico" aria-hidden="true">
              {i.icon}
            </span>
            {i.label}
            <span className="nav-chevron" aria-hidden="true">
              ›
            </span>
          </button>
          {open && (
            <div className="nav-sub" id={`sub-${i.key}`}>
              {i.children.map((c) => (
                <a key={c.path} href={c.path} aria-current={current(c.path)} onClick={onNavigate}>
                  {c.label}
                </a>
              ))}
            </div>
          )}
        </div>
      )
    })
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
          {renderItems()}
        </nav>
        <div className="nav-foot">
          <a href="/settings">Settings</a>
          <a
            href="/login"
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
            {!isPlatformOwner && (
              <input
                className="input search"
                type="search"
                placeholder="Search customers, sales…"
                aria-label="Search"
              />
            )}
            {action && (
              <a className="btn btn-desktop" href={action.to}>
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
          <nav className="drawer" aria-label="Menu" onClick={(e) => e.stopPropagation()}>
            <div className="logo">
              <SidebarMark logo={settings.business?.logo} />
              <span>
                SMME Manager
                <span className="biz-sub">
                  {settings.business?.name || `${userName}’s workspace`}
                </span>
              </span>
            </div>
            {renderItems(closeMenu)}
            <a href="/settings" onClick={closeMenu}>
              Settings & help
            </a>
            <a
              href="/login"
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

      {!isPlatformOwner && (
        <>
          <nav className="bottom-tabs" aria-label="Mobile">
            {can('dashboard') && (
              <a href="/dashboard" aria-current={current('/dashboard')}>
                Home
              </a>
            )}
            {can('sales') && (
              <a href="/sales" aria-current={current('/sales')}>
                Sales
              </a>
            )}
            {settings.productList && can('products') ? (
              <a href="/products" aria-current={current('/products')}>
                Products
              </a>
            ) : (
              can('income') && (
                <a href="/income" aria-current={current('/income')}>
                  Income
                </a>
              )
            )}
            {can('customers') && (
              <a href="/customers" aria-current={current('/customers')}>
                Customers
              </a>
            )}
          </nav>
          {(action || can('sales', 'add')) && (
            <a
              className="fab"
              href={action?.to ?? '/sales/new'}
              aria-label={action?.label ?? 'Add sale'}
            >
              +
            </a>
          )}
        </>
      )}
    </div>
  )
}
