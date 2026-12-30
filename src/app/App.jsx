import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import AppShell from '@/components/AppShell'
import { Toast } from '@/components/ui'
import usePermissions from '@/hooks/usePermissions'
import { navigate, useRoute } from '@/lib/router'
import { UNAUTHORIZED_EVENT } from '@/services/api'
import ComingSoonPage from '@/pages/ComingSoonPage'
import CustomersPage from '@/pages/CustomersPage'
import DashboardPage from '@/pages/DashboardPage'
import LoginPage from '@/pages/LoginPage'
import MoneyPage from '@/pages/MoneyPage'
import ProductsPage from '@/pages/ProductsPage'
import RolesPage from '@/pages/RolesPage'
import QuotesPage from '@/pages/QuotesPage'
import RegisterPage from '@/pages/RegisterPage'
import ReportsPage from '@/pages/ReportsPage'
import SalesPage from '@/pages/SalesPage'
import SettingsPage from '@/pages/SettingsPage'
import SetupPage from '@/pages/SetupPage'
import TeamPage from '@/pages/TeamPage'
import UsersPage from '@/pages/UsersPage'
import { refreshSession, sessionExpired } from '@/store/slices/authSlice'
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

const PUBLIC = ['/login', '/register']

/** Screen table: route -> title, permission section, top-bar action and page element. */
const SCREENS = {
  '/dashboard': { title: 'Dashboard', section: 'dashboard', page: <DashboardPage /> },
  '/sales': {
    title: 'Sales',
    section: 'sales',
    action: { label: '+ Add sale', to: '/sales/new' },
    page: <SalesPage mode="list" />,
  },
  '/sales/new': { title: 'Add sale', section: 'sales', page: <SalesPage mode="new" /> },
  '/customers': { title: 'Customers', section: 'customers', page: <CustomersPage /> },
  '/quotes': {
    title: 'Quotes & invoices',
    section: 'quotes',
    action: { label: '+ New quote', to: '/quotes/new' },
    page: <QuotesPage mode="list" />,
  },
  '/quotes/new': { title: 'New quote', section: 'quotes', page: <QuotesPage mode="new" /> },
  '/invoices/new': {
    title: 'New invoice',
    section: 'quotes',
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
  '/reports': { title: 'Reports', section: 'reports', page: <ReportsPage /> },
  '/team': { title: 'Team & roles', section: 'team', page: <TeamPage /> },
  '/roles': { title: 'Role management', section: 'team', page: <RolesPage /> },
  '/users': { title: 'User management', section: 'team', page: <UsersPage /> },
  '/settings': { title: 'Settings & help', page: <SettingsPage /> },
}

function App() {
  const route = useRoute()
  const dispatch = useDispatch()
  const { can } = usePermissions()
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
  const permissionKey = JSON.stringify(user?.permissions ?? {})
  useEffect(() => {
    if (!userId) return
    const perms = JSON.parse(permissionKey)
    const view = (section) => Boolean(perms[section]?.view)
    dispatch(fetchSettings())
    if (view('customers')) dispatch(fetchCustomers())
    if (view('products')) dispatch(fetchProducts())
    if (view('sales')) dispatch(fetchSales())
    if (view('income')) dispatch(fetchIncome())
    if (view('expenses')) dispatch(fetchExpenses())
    if (view('quotes')) dispatch(fetchQuotes())
    if (view('team')) {
      dispatch(fetchRoles())
      dispatch(fetchUsers())
    }
  }, [userId, permissionKey, dispatch])

  useEffect(() => {
    if (userId) dispatch(refreshSession())
  }, [userId, dispatch])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => dispatch(clearToast()), 3000)
    return () => clearTimeout(t)
  }, [toast, dispatch])

  // Route guards.
  useEffect(() => {
    if (!user && !PUBLIC.includes(route)) navigate('/login')
    if (user && (PUBLIC.includes(route) || route === '/')) navigate('/dashboard')
  }, [user, route])

  if (!user) return route === '/register' ? <RegisterPage /> : <LoginPage />
  if (route === '/setup') return <SetupPage name={user.name} />

  const screen = SCREENS[route]
  const fallback = route.slice(1).replace(/^./, (c) => c.toUpperCase()) || 'Dashboard'

  return (
    <>
      <AppShell
        route={route}
        title={screen?.title ?? fallback}
        action={screen?.action && can(screen.section, 'add') ? screen.action : undefined}
      >
        {screen && screen.section && !can(screen.section) ? (
          <div className="card access-denied">
            <h2>You don’t have access to this section</h2>
            <p className="hint">Ask the business owner to update your role.</p>
          </div>
        ) : (
          (screen?.page ?? <ComingSoonPage name={fallback} />)
        )}
      </AppShell>
      <Toast message={toast} tone={toastTone} />
    </>
  )
}

export default App
