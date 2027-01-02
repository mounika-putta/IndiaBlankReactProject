import { useEffect, useRef } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import AppShell from '@/components/AppShell'
import usePermissions from '@/hooks/usePermissions'
import notify from '@/lib/notify'
import { navigate, useRoute } from '@/lib/router'
import ActivatePage from '@/pages/ActivatePage'
import BusinessesPage from '@/pages/BusinessesPage'
import BusinessPage from '@/pages/BusinessPage'
import { UNAUTHORIZED_EVENT } from '@/services/api'
import CategoriesPage from '@/pages/CategoriesPage'
import CustomersPage from '@/pages/CustomersPage'
import DashboardPage from '@/pages/DashboardPage'
import LoginPage from '@/pages/LoginPage'
import ForgotPasswordPage from '@/pages/ForgotPasswordPage'
import MoneyPage from '@/pages/MoneyPage'
import ProductsPage from '@/pages/ProductsPage'
import RolesPage from '@/pages/RolesPage'
import QuotesPage from '@/pages/QuotesPage'
import RegisterPage from '@/pages/RegisterPage'
import ReportsPage from '@/pages/ReportsPage'
import ResetPasswordPage from '@/pages/ResetPasswordPage'
import SalesPage from '@/pages/SalesPage'
import SettingsPage from '@/pages/SettingsPage'
import SetupPage from '@/pages/SetupPage'
import TeamPage from '@/pages/TeamPage'
import UsersPage from '@/pages/UsersPage'
import { refreshSession, sessionExpired } from '@/store/slices/authSlice'
import { fetchCategories } from '@/store/slices/categorySlice'
import { fetchCustomers } from '@/store/slices/customerSlice'
import { fetchExpenses } from '@/store/slices/expenseSlice'
import { fetchIncome } from '@/store/slices/incomeSlice'
import { fetchProducts } from '@/store/slices/productSlice'
import { fetchQuotes } from '@/store/slices/quoteSlice'
import { fetchRoles } from '@/store/slices/roleSlice'
import { fetchSales } from '@/store/slices/saleSlice'
import { fetchSettings } from '@/store/slices/settingsSlice'
import { clearToast } from '@/store/slices/uiSlice'
import { fetchUsers } from '@/store/slices/userSlice'

const PUBLIC = ['/login', '/register', '/forgot']
/** The only screens for the platform Owner, who has no business of their own. */
const PLATFORM_ROUTES = ['/tenant-registration', '/tenants', '/settings']
/** Opened from an emailed link, so they work whether or not someone is signed in on this browser. */
const EMAIL_LINKS = { '/activate': ActivatePage, '/reset': ResetPasswordPage }

/** Screen table: route -> title, permission section, top-bar action and page element. */
const SCREENS = {
  '/dashboard': { title: 'Dashboard', section: 'dashboard', page: <DashboardPage /> },
  '/sales': {
    title: 'Sales',
    section: 'sales',
    action: { label: '+ Add sale', to: '/sales/new' },
    page: <SalesPage mode="list" />,
  },
  '/sales/new': {
    title: 'Add sale',
    section: 'sales',
    need: 'add',
    page: <SalesPage mode="new" />,
  },
  '/customers': { title: 'Customers', section: 'customers', page: <CustomersPage /> },
  '/quotes': {
    title: 'Quotes & invoices',
    section: 'quotes',
    action: { label: '+ New quote', to: '/quotes/new' },
    page: <QuotesPage mode="list" />,
  },
  '/quotes/new': {
    title: 'New quote',
    section: 'quotes',
    need: 'add',
    page: <QuotesPage mode="new" />,
  },
  '/invoices/new': {
    title: 'New invoice',
    section: 'quotes',
    need: 'add',
    page: <QuotesPage mode="new" docType="Invoice" />,
  },
  '/income': {
    title: 'Income',
    section: 'income',
    page: <MoneyPage key="income" kind="income" />,
  },
  '/expenses': {
    title: 'Expenses',
    section: 'expenses',
    page: <MoneyPage key="expenses" kind="expenses" />,
  },
  '/products': { title: 'Products & stock', section: 'products', page: <ProductsPage /> },
  '/categories': { title: 'Categories', section: 'products', page: <CategoriesPage /> },
  '/reports': { title: 'Reports', section: 'reports', page: <ReportsPage /> },
  '/team': { title: 'Team & roles', section: 'team', page: <TeamPage /> },
  '/roles': { title: 'Role management', section: 'team', ownerOnly: true, page: <RolesPage /> },
  '/users': { title: 'User management', section: 'team', ownerOnly: true, page: <UsersPage /> },
  '/tenant-registration': {
    title: 'Tenant registration',
    platformOnly: true,
    page: <RegisterPage byOwner />,
  },
  '/tenants': { title: 'All businesses', platformOnly: true, page: <BusinessesPage /> },
  '/settings': { title: 'Settings & help', page: <SettingsPage /> },
}

/** Where to go when a screen is not allowed, in menu order. */
const HOMES = [
  '/dashboard',
  '/sales',
  '/customers',
  '/quotes',
  '/income',
  '/expenses',
  '/products',
  '/reports',
  '/team',
]

/** Signs out any current session first, so "Sign in" leads to the login screen afterwards. */
function EmailLinkRoute({ signedIn, page: Page }) {
  const dispatch = useDispatch()
  useEffect(() => {
    if (signedIn) dispatch(sessionExpired())
  }, [signedIn, dispatch])
  return <Page />
}

function App() {
  const route = useRoute()
  const dispatch = useDispatch()
  const { can, isOwner, isPlatformOwner } = usePermissions()
  const user = useSelector((s) => s.auth.user)
  const toast = useSelector((s) => s.ui.toast)
  const toastTone = useSelector((s) => s.ui.toastTone)

  // Sign out when the API says our token is no longer valid.
  useEffect(() => {
    const onExpired = () => dispatch(sessionExpired())
    window.addEventListener(UNAUTHORIZED_EVENT, onExpired)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onExpired)
  }, [dispatch])

  // Once signed in: refresh permissions and load only what this role is allowed to see.
  const userId = user?.id
  const needsBusiness = Boolean(user?.needsBusiness) // no business yet: the API refuses its data
  const permissionKey = JSON.stringify(user?.permissions ?? {})
  useEffect(() => {
    // The platform Owner has no business data to load: the API would refuse it.
    if (!userId || needsBusiness || isPlatformOwner) return
    const perms = JSON.parse(permissionKey)
    const view = (section) => Boolean(perms[section]?.view)
    dispatch(fetchSettings())
    if (view('customers')) dispatch(fetchCustomers())
    if (view('products')) {
      dispatch(fetchProducts())
      dispatch(fetchCategories())
    }
    if (view('sales')) dispatch(fetchSales())
    if (view('income')) dispatch(fetchIncome())
    if (view('expenses')) dispatch(fetchExpenses())
    if (view('quotes')) dispatch(fetchQuotes())
    if (view('team')) {
      dispatch(fetchRoles())
      dispatch(fetchUsers())
    }
  }, [userId, needsBusiness, isPlatformOwner, permissionKey, dispatch])

  useEffect(() => {
    if (userId) dispatch(refreshSession())
  }, [userId, dispatch])

  useEffect(() => {
    if (!toast) return
    notify(toast, toastTone)
    dispatch(clearToast())
  }, [toast, toastTone, dispatch])

  const signedOut = useRef(!userId)

  // What this role may open. Typing an address or using Back cannot get round it.
  const allowed = (path) => {
    // The Setup checklist is for the business owner (the Tenant role) only.
    if (path === '/setup') return isOwner && !isPlatformOwner
    if (isPlatformOwner && !PLATFORM_ROUTES.includes(path)) return false
    const target = SCREENS[path]
    if (!target) return false
    if (target.platformOnly) return isPlatformOwner
    if (target.ownerOnly && !isOwner) return false
    return !target.section || can(target.section, target.need)
  }
  const home = isPlatformOwner
    ? '/tenants'
    : (HOMES.find((p) => can(SCREENS[p].section)) ?? '/settings')
  const blocked = Boolean(user) && !needsBusiness && !EMAIL_LINKS[route] && !allowed(route)

  // Route guards. Redirects replace the history entry.
  useEffect(() => {
    if (!userId) {
      signedOut.current = true
      if (!PUBLIC.includes(route) && !EMAIL_LINKS[route]) navigate('/login', { replace: true })
    } else if (signedOut.current) {
      // Every sign-in continues to the welcome screen. A restored session does not.
      signedOut.current = false
      navigate(isPlatformOwner ? '/tenants' : isOwner ? '/setup' : home, { replace: true })
    } else if (blocked) navigate(home, { replace: true })
    // Keyed on the id: a session refresh must not redirect a second time before the address changes.
  }, [userId, isOwner, isPlatformOwner, route, blocked, home])

  if (EMAIL_LINKS[route])
    return <EmailLinkRoute signedIn={Boolean(user)} page={EMAIL_LINKS[route]} />
  if (!user) {
    if (route === '/register') return <RegisterPage />
    if (route === '/forgot') return <ForgotPasswordPage />
    return <LoginPage />
  }

  if (needsBusiness) return <BusinessPage />

  // The redirect above is on its way: don't flash a screen this role may not see.
  if (blocked) return null

  if (route === '/setup') return <SetupPage name={user.name} />

  const screen = SCREENS[route]

  return (
    <AppShell
      route={route}
      title={screen?.title ?? ''}
      action={screen?.action && can(screen.section, 'add') ? screen.action : undefined}
    >
      {screen?.page}
    </AppShell>
  )
}

export default App
