import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { Provider } from 'react-redux'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { navigate } from '@/lib/router'
import App from '@/app/App'
import { makeStore } from '@/store/index'

const ALL = { view: true, add: true, edit: true, delete: true }
const NONE = { view: false, add: false, edit: false, delete: false }
const SECTIONS = [
  'dashboard',
  'sales',
  'customers',
  'quotes',
  'income',
  'expenses',
  'products',
  'reports',
  'team',
]

const sessionFor = (role, permissions) => ({
  token: 'test-token',
  user: {
    id: 1,
    name: 'Thandi',
    contact: 'thandi@email.co.za',
    role,
    businessName: '',
    permissions,
  },
})
const owner = sessionFor('Owner', Object.fromEntries(SECTIONS.map((s) => [s, ALL])))
const cashier = sessionFor('Cashier', {
  ...Object.fromEntries(SECTIONS.map((s) => [s, NONE])),
  dashboard: { ...NONE, view: true },
  sales: { ...NONE, view: true, add: true },
  customers: { ...NONE, view: true, add: true, edit: true },
})

const SALES = [
  {
    id: 1,
    date: '2026-12-18',
    customerId: 1,
    customerName: 'Lindiwe Ndlovu',
    channel: 'WhatsApp',
    lines: [{ description: '2 cakes', qty: 2, price: 320 }],
    discount: 0,
    total: 640,
    payment: 'Paid',
    draft: false,
  },
]

const DOCS = [
  {
    id: 7,
    type: 'Invoice',
    status: 'Part paid',
    date: '2026-12-01',
    validUntil: '2026-12-10', // long past: still owing, so it shows as Overdue
    customerName: 'Sipho Mbeki',
    lines: [{ description: 'Catering', qty: 1, price: 2800 }],
    total: 2800,
    amountPaid: 1000,
  },
  {
    id: 8,
    type: 'Quote',
    status: 'Draft',
    date: '2026-12-02',
    customerName: 'Zanele K',
    lines: [{ description: 'Cake', qty: 1, price: 500 }],
    total: 500,
    amountPaid: 0,
  },
]

const perm = (view, add = view, edit = view, del = false) => ({ view, add, edit, delete: del })
const ROLES = [
  {
    id: 1,
    name: 'Owner',
    description: 'Full control',
    people: 1,
    locked: true,
    permissions: Object.fromEntries(SECTIONS.map((s) => [s, perm(true, true, true, true)])),
  },
  {
    id: 2,
    name: 'Cashier',
    description: 'Records sales',
    people: 0,
    locked: false,
    permissions: Object.fromEntries(
      SECTIONS.map((s) => [s, perm(s === 'sales' || s === 'customers', false, false)]),
    ),
  },
]

/** Minimal stand-in for the SMME API. */
function mockApi({ login = owner } = {}) {
  const calls = []
  const roleList = [...ROLES] // roles added during a test come back on the next load, like the real API
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url, init = {}) => {
      const path = new URL(url).pathname.replace(/^\/api/, '')
      const method = init.method ?? 'GET'
      calls.push(`${method} ${path}`)
      if (init.body) (calls.bodies ??= {})[`${method} ${path}`] = JSON.parse(init.body)
      const json = (body, status = 200) => new Response(JSON.stringify(body), { status })

      if (path === '/auth/login' && method === 'POST') {
        const { contact, password } = JSON.parse(init.body)
        if (contact.startsWith('pending'))
          return json(
            { title: 'Please verify your email address first.', code: 'activation_required' },
            403,
          )
        return password === 'wrongpass'
          ? json({ title: 'That email/mobile number or password is not right.', status: 401 }, 401)
          : json(login)
      }
      if (path === '/auth/register')
        return json({ email: 'thandi@email.co.za', emailSent: true, message: 'Account created.' })
      if (path === '/auth/activate')
        return json(
          {
            title: 'Your activation link has expired. Please request a new activation link.',
            code: 'activation_expired',
          },
          410,
        )
      if (path === '/auth/me') return json(login.user)
      if (path === '/auth/forgot-password')
        return json({ message: 'If an account matches those details, we have emailed a link.' })
      if (path === '/auth/verify-reset-token')
        return JSON.parse(init.body).token === 'good'
          ? json({ message: 'This link is valid.' })
          : json({ title: 'Your password reset link has expired.', code: 'reset_expired' }, 410)
      if (path === '/auth/reset-password') return json({ message: 'Your password has been reset.' })
      if (path === '/settings')
        return json({
          productList: true,
          stockCounting: true,
          quotesModule: true,
          business: { name: '' },
        })
      if (path === '/sales') return json(SALES)
      if (path === '/quotes') return json(DOCS)
      if (path === '/roles' && method === 'GET') return json(roleList)
      if (path === '/users' && method === 'GET')
        return json([
          {
            id: 1,
            name: 'Thandi',
            contact: 'thandi@email.co.za',
            roleId: 1,
            role: 'Owner',
            isActive: true,
            restrictedScreens: [],
          },
          {
            id: 5,
            name: 'Sam',
            contact: 'sam@x.co',
            roleId: 2,
            role: 'Cashier',
            isActive: true,
            restrictedScreens: [],
          },
        ])
      if (path === '/users' && method === 'POST')
        return json({ ...JSON.parse(init.body), id: 20, role: 'Cashier', password: undefined })
      if (path === '/roles' && method === 'POST') {
        const added = { ...JSON.parse(init.body), id: 9, people: 0, locked: false }
        roleList.unshift(added)
        return json(added)
      }
      if (path.startsWith('/roles/') && method === 'PUT')
        return json({ ...JSON.parse(init.body), people: 0 })
      if (path.startsWith('/roles/') && method === 'DELETE')
        return new Response(null, { status: 204 })
      if (path === '/quotes/7/payments' && method === 'POST') {
        const { amount } = JSON.parse(init.body)
        const paid = DOCS[0].amountPaid + amount
        return json({ ...DOCS[0], amountPaid: paid, status: paid >= 2800 ? 'Paid' : 'Part paid' })
      }
      if (path === '/products' && method === 'GET')
        return json([{ id: 5, name: 'Cake box', trackStock: true, stock: 3, lowStockLevel: 5 }])
      if (path === '/products/5/stock' && method === 'POST') {
        const sent = JSON.parse(init.body)
        calls.push(sent)
        return json({ id: 5, name: 'Cake box', trackStock: true, stock: 3 + sent.change })
      }
      if (path === '/expenses' && method === 'GET')
        return json([
          {
            id: 3,
            date: new Date().toISOString().slice(0, 10),
            description: 'Flour',
            category: 'Stock',
            amount: 250,
            method: 'EFT',
            supplier: 'Makro',
            attachments: [{ id: 4, fileName: 'slip.png', contentType: 'image/png', size: 2048 }],
          },
        ])
      if (path === '/expenses' && method === 'POST') {
        const sent = JSON.parse(init.body)
        calls.push(sent)
        return json({ ...sent, id: 9, attachments: [] })
      }
      if (path === '/platform/businesses' && method === 'GET')
        return json([
          {
            id: 13,
            name: 'Mounika Bakes',
            users: 2,
            activeUsers: 2,
            roles: 3,
            customers: 4,
            products: 1,
            sales: 7,
            quotes: 0,
          },
        ])
      if (path === '/platform/businesses/13')
        return json({
          summary: {
            id: 13,
            name: 'Mounika Bakes',
            users: 2,
            activeUsers: 2,
            roles: 3,
            customers: 4,
            products: 1,
            sales: 7,
            quotes: 0,
          },
          users: [
            {
              id: 14,
              name: 'Mounika',
              contact: 'm@x.co',
              role: 'Tenant',
              isActive: true,
              screens: ['sales'],
            },
          ],
          roles: [],
          activity: [],
        })
      return json([])
    }),
  )
  return calls
}

const renderApp = () =>
  render(
    <Provider store={makeStore()}>
      <App />
    </Provider>,
  )

const signIn = (contact = 'thandi@email.co.za', password = 'secret123') => {
  fireEvent.change(screen.getByLabelText('Email or mobile number'), { target: { value: contact } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
}

describe('App', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/')
  })
  afterEach(() => {
    localStorage.clear()
    vi.unstubAllGlobals()
  })

  it('shows the login screen to signed-out users', () => {
    mockApi()
    renderApp()
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
  })

  it('requires only name, contact and password to register', () => {
    mockApi()
    window.history.pushState(null, '', '/register')
    renderApp()
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.getByText('Please enter your full name.')).toBeInTheDocument()
    expect(
      screen.getByText('Please enter your email address or mobile number.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Please enter a password.')).toBeInTheDocument()
    expect(screen.getByText('Please confirm your password.')).toBeInTheDocument()
    expect(screen.getAllByRole('alert')).toHaveLength(4)
  })

  it('rejects badly formatted values and asks a mobile registrant for an email', () => {
    const calls = mockApi()
    window.history.pushState(null, '', '/register')
    renderApp()
    const type = (label, value) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } })
    type('Full name', 'Thandi')
    type('Email address or mobile number', '082 123 4567')
    type('Password', 'password')
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.getByLabelText('Email address for activation')).toBeInTheDocument()
    expect(
      screen.getByText('Please enter an email address so we can send your activation link.'),
    ).toBeInTheDocument()
    expect(screen.getByText(/upper-case letter/)).toBeInTheDocument()
    expect(calls).not.toContain('POST /auth/register')
  })

  it('registers without signing in and asks the user to check their email', async () => {
    mockApi()
    window.history.pushState(null, '', '/register')
    renderApp()
    const type = (label, value) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } })
    type('Full name', 'Thandi Mokoena')
    type('Email address or mobile number', 'thandi@email.co.za')
    type('Password', 'Str0ng!pass')
    type('Confirm password', 'Str0ng!pasS')
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.getByText('The passwords do not match.')).toBeInTheDocument()
    type('Confirm password', 'Str0ng!pass')
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument()
    expect(localStorage.getItem('smme.token')).toBeNull()
  })

  it('shows the expiry message and a resend option for an old activation link', async () => {
    mockApi()
    window.history.pushState(null, '', '/activate?token=old')
    renderApp()
    expect(
      await screen.findByText(
        'Your activation link has expired. Please request a new activation link.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Resend activation email' })).toBeInTheDocument()
  })

  it('offers to resend the email when an inactive account signs in', async () => {
    mockApi()
    renderApp()
    signIn('pending@email.co.za')
    expect(await screen.findByText('Please verify your email address first.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Resend activation email' })).toBeInTheDocument()
  })

  it('shows the API error when the password is wrong', async () => {
    mockApi()
    renderApp()
    signIn('thandi@email.co.za', 'wrongpass')
    expect(
      await screen.findByText('That email/mobile number or password is not right.'),
    ).toBeInTheDocument()
  })

  it('signs in, calls the API with the token and shows the left menu and sales', async () => {
    const calls = mockApi()
    renderApp()
    signIn()
    expect(await screen.findByRole('heading', { name: /get you started/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Go to dashboard →' }))
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Main' })
    fireEvent.click(within(nav).getByRole('link', { name: /Sales/ }))
    expect(await screen.findByText('Lindiwe Ndlovu')).toBeInTheDocument()
    expect(calls).toContain('GET /sales')
    expect(localStorage.getItem('smme.token')).toBe('test-token')
  })

  it('only loads and shows what the Cashier role may use', async () => {
    const calls = mockApi({ login: cashier })
    renderApp()
    signIn('cashier@shop.co.za')
    await screen.findByRole('heading', { name: 'Dashboard' })
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(within(nav).getByRole('link', { name: /Customers/ })).toBeInTheDocument()
    expect(within(nav).queryByRole('link', { name: /Expenses/ })).toBeNull()
    expect(within(nav).queryByRole('link', { name: /Team/ })).toBeNull()
    expect(calls).toContain('GET /customers')
    expect(calls).not.toContain('GET /expenses')
    expect(calls).not.toContain('GET /roles')
  })

  it('lists invoices with Overdue status, a Receipts tab and records a payment', async () => {
    const calls = mockApi()
    renderApp()
    signIn()
    fireEvent.click(await screen.findByRole('button', { name: 'Go to dashboard →' }))
    await screen.findByRole('heading', { name: 'Dashboard' })
    const nav = screen.getByRole('navigation', { name: 'Main' })
    fireEvent.click(within(nav).getByRole('link', { name: /Quotes & Invoices/ }))
    expect(await screen.findByText('Sipho Mbeki')).toBeInTheDocument()
    expect(screen.getByText('Overdue')).toBeInTheDocument()
    // Receipts tab: only invoices with a payment recorded (the quote is not listed).
    fireEvent.click(screen.getByRole('button', { name: 'Receipts' }))
    expect(screen.queryByText('Zanele K')).toBeNull()
    expect(screen.getByText('REC-0007')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Invoices' }))
    fireEvent.click(screen.getByRole('button', { name: 'View' }))
    expect(await screen.findByText('Balance owing')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Amount received'), { target: { value: '800' } })
    fireEvent.click(screen.getByRole('button', { name: 'Record payment' }))
    await screen.findByText('Payment recorded')
    expect(calls).toContain('POST /quotes/7/payments')
  })

  it('views a receipt and saves an expense with an attachment', async () => {
    const calls = mockApi()
    renderApp()
    signIn()
    fireEvent.click(await screen.findByRole('button', { name: 'Go to dashboard →' }))
    await screen.findByRole('heading', { name: 'Dashboard' })
    const nav = screen.getByRole('navigation', { name: 'Main' })
    fireEvent.click(within(nav).getByRole('link', { name: /Expenses/ }))

    fireEvent.click(await screen.findByRole('button', { name: 'View slip.png' }))
    expect(await screen.findByRole('img', { name: 'slip.png' })).toBeInTheDocument()
    expect(calls).toContain('GET /expenses/3/attachments/4')
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))

    fireEvent.click(screen.getByRole('button', { name: '+ Expense' }))
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: 'Boxes' } })
    fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '80.50' } })
    fireEvent.change(screen.getByLabelText('Supplier / recipient (optional)'), {
      target: { value: 'PackCo' },
    })
    fireEvent.change(screen.getByLabelText('Receipt / attachment (optional)'), {
      target: { files: [new File(['%PDF'], 'bill.pdf', { type: 'application/pdf' })] },
    })
    expect(await screen.findByText('bill.pdf')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Save expense' }))
    await screen.findByText('Expense saved')
    const sent = calls.find((c) => typeof c === 'object')
    expect(sent).toMatchObject({ supplier: 'PackCo', amount: 80.5 })
    expect(sent.newAttachments).toEqual([
      { fileName: 'bill.pdf', contentType: 'application/pdf', data: btoa('%PDF') },
    ])
  })

  it('increases and decreases stock with a reason', async () => {
    const calls = mockApi()
    renderApp()
    signIn()
    fireEvent.click(await screen.findByRole('button', { name: 'Go to dashboard →' }))
    await screen.findByRole('heading', { name: 'Dashboard' })
    const nav = screen.getByRole('navigation', { name: 'Main' })
    fireEvent.click(within(nav).getByRole('link', { name: /Products/ }))
    expect(await screen.findByText('Low stock')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Adjust stock' }))
    fireEvent.click(screen.getByRole('button', { name: 'Decrease' }))
    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Update stock' }))
    expect(screen.getByText('Only 3 in stock.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Quantity'), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Damaged' }))
    fireEvent.click(screen.getByRole('button', { name: 'Update stock' }))
    await screen.findByText('Stock updated')
    expect(calls.find((c) => typeof c === 'object')).toEqual({ change: -2, reason: 'Damaged' })
  })

  it('blocks a duplicate customer email and adds a new customer from a quote', async () => {
    const calls = mockApi()
    const base = globalThis.fetch
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url, init = {}) => {
        const path = new URL(url).pathname.replace(/^\/api/, '')
        const method = init.method ?? 'GET'
        const json = (body) => new Response(JSON.stringify(body))
        if (path === '/customers' && method === 'GET')
          return json([{ id: 1, name: 'Lindiwe Ndlovu', email: 'lindi@mail.co.za' }])
        if ((path === '/customers' || path === '/quotes') && method === 'POST') {
          const sent = JSON.parse(init.body)
          calls.push(`${method} ${path}`, sent)
          return json({ ...sent, id: 20 })
        }
        if (path === '/products') return json([{ id: 5, name: 'Cake box', price: 45 }])
        return base(url, init)
      }),
    )
    renderApp()
    signIn()
    fireEvent.click(await screen.findByRole('button', { name: 'Go to dashboard →' }))
    await screen.findByRole('heading', { name: 'Dashboard' })
    const nav = screen.getByRole('navigation', { name: 'Main' })
    fireEvent.click(within(nav).getByRole('link', { name: /Customers/ }))
    await screen.findByText('lindi@mail.co.za')
    const type = (label, value) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } })

    fireEvent.click(screen.getByRole('button', { name: '+ Add customer' }))
    type('Customer name', 'Someone Else')
    type('Phone number', '082 123 4567')
    type('Email address', ' LINDI@mail.co.za ')
    fireEvent.click(screen.getByRole('button', { name: 'Save customer' }))
    expect(screen.getByText('Lindiwe Ndlovu already uses this email address.')).toBeInTheDocument()
    expect(calls).not.toContain('POST /customers')

    act(() => navigate('/quotes/new'))
    await screen.findByRole('button', { name: 'Save quote' })
    type('Customer', 'Ben Dube')
    fireEvent.click(screen.getByRole('button', { name: 'Save quote' })) // no contact details yet
    type('Customer', 'Lindiwe Ndlovu')
    expect(screen.getByLabelText('Email address')).toHaveValue('lindi@mail.co.za')
    expect(screen.getByLabelText('Email address')).toHaveAttribute('readonly')
    type('Customer', 'Ben Dube')
    fireEvent.click(await screen.findByRole('button', { name: 'Save quote' }))
    expect(calls).not.toContain('POST /quotes')
    type('Phone number', '082 765 4321')
    type('Email address', 'ben@mail.co.za')
    type('Line 1 description', 'Cake box')
    expect(screen.getByLabelText('Line 1 price')).toHaveValue(45)
    fireEvent.click(await screen.findByRole('button', { name: 'Save quote' }))
    await screen.findByText('Quote saved')
    const [customer, quote] = calls.filter((c) => typeof c === 'object')
    expect(customer).toMatchObject({ name: 'Ben Dube', email: 'ben@mail.co.za' })
    expect(quote).toMatchObject({ customerId: 20, customerName: 'Ben Dube' })
  })

  it('opens the full menu from the mobile menu button', async () => {
    mockApi()
    renderApp()
    signIn()
    fireEvent.click(await screen.findByRole('button', { name: 'Go to dashboard →' }))
    await screen.findByRole('heading', { name: 'Dashboard' })
    fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
    const menu = screen.getByRole('navigation', { name: 'Menu' })
    expect(within(menu).getByRole('link', { name: /Quotes & Invoices/ })).toBeInTheDocument()
    expect(within(menu).getByRole('link', { name: /Team & Roles/ })).toBeInTheDocument()
  })

  it('asks for a reset link without saying whether the account exists', async () => {
    window.history.pushState(null, '', '/forgot')
    const calls = mockApi()
    renderApp()

    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }))
    expect(
      screen.getByText('Please enter your email address or mobile number.'),
    ).toBeInTheDocument()
    expect(calls).not.toContain('POST /auth/forgot-password')

    fireEvent.change(screen.getByLabelText(/Email or mobile number/), {
      target: { value: '082 123 4567' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }))
    expect(await screen.findByText(/If an account matches those details/)).toBeInTheDocument()
  })

  it('checks the reset link and both passwords before resetting', async () => {
    window.history.pushState(null, '', '/reset?token=good')
    const calls = mockApi()
    renderApp()

    const type = (label, value) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } })
    await screen.findByRole('heading', { name: 'Choose a new password' })
    type(/^New password/, 'N3w!passw0rd')
    type(/^Confirm new password/, 'N3w!passw0rD')
    fireEvent.click(screen.getByRole('button', { name: 'Reset password' }))
    expect(screen.getByText('The passwords do not match.')).toBeInTheDocument()
    expect(calls).not.toContain('POST /auth/reset-password')

    type(/^Confirm new password/, 'N3w!passw0rd')
    fireEvent.click(screen.getByRole('button', { name: 'Reset password' }))
    expect(await screen.findByText('Your password has been reset.')).toBeInTheDocument()
  })

  it('shows no password fields for an expired reset link', async () => {
    window.history.pushState(null, '', '/reset?token=old')
    mockApi()
    renderApp()

    expect(await screen.findByText('Your password reset link has expired.')).toBeInTheDocument()
    expect(screen.queryByLabelText(/^New password/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Request a new link' })).toBeInTheDocument()
  })

  it('validates each change-password field', async () => {
    mockApi()
    renderApp()
    signIn()
    fireEvent.click(await screen.findByRole('button', { name: 'Go to dashboard →' }))
    await screen.findByRole('heading', { name: 'Dashboard' })
    act(() => navigate('/settings'))
    await screen.findByRole('heading', { name: 'Change password' })

    const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Change password' }))
    submit()
    expect(screen.getByText('Enter your current password.')).toBeInTheDocument()
    expect(screen.getByText('Please enter a password.')).toBeInTheDocument()
    expect(screen.getByText('Please confirm your password.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/^New password/), { target: { value: 'weakpass' } })
    submit()
    expect(screen.getByText(/upper-case letter, a lower-case letter/)).toBeInTheDocument()
  })

  it('shows Role Management to the Owner only and supports add, view, edit and delete', async () => {
    const calls = mockApi()
    renderApp()
    signIn()
    fireEvent.click(await screen.findByRole('button', { name: 'Go to dashboard →' }))
    await screen.findByRole('heading', { name: 'Dashboard' })
    const nav = screen.getByRole('navigation', { name: 'Main' })
    fireEvent.click(within(nav).getByRole('button', { name: /User Management/ }))
    fireEvent.click(within(nav).getByRole('link', { name: 'Roles' }))
    expect(await screen.findByRole('heading', { name: 'Roles' })).toBeInTheDocument()
    // View: matrix is read only.
    fireEvent.click(await screen.findByRole('button', { name: 'View Cashier role' }))
    expect(screen.getByLabelText('Sales – view')).toBeDisabled()
    // A name that already exists (any capitals, extra spaces) is refused before anything is sent.
    fireEvent.click(screen.getByRole('button', { name: 'Add role' }))
    fireEvent.change(screen.getByLabelText('Role name'), { target: { value: '  cashier ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save role' }))
    expect(await screen.findByText(/already exists/)).toBeInTheDocument()
    expect(calls).not.toContain('POST /roles')
    // Add a role with the matrix.
    fireEvent.click(screen.getByRole('button', { name: 'Add role' }))
    fireEvent.change(screen.getByLabelText('Role name'), { target: { value: 'Stock helper' } })
    // Screen mapping is compulsory.
    fireEvent.click(screen.getByRole('button', { name: 'Save role' }))
    expect(screen.getByText('Select at least one screen for this role.')).toBeInTheDocument()
    expect(calls).not.toContain('POST /roles')
    fireEvent.click(screen.getByLabelText('Products & stock – add'))
    expect(screen.getByLabelText('Products & stock – view')).toBeChecked() // add implies view
    fireEvent.click(screen.getByRole('button', { name: 'Save role' }))
    await screen.findByText('Role added')
    expect(calls).toContain('POST /roles')
    // Delete.
    vi.stubGlobal('confirm', () => true)
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Stock helper role' })) // the list shows a loader first
    await screen.findByText('Role deleted')
    expect(calls).toContain('DELETE /roles/9') // the role just added is listed first
  })

  it('hides Role Management from non-owners', async () => {
    mockApi({ login: cashier })
    renderApp()
    signIn('cashier@shop.co.za')
    await screen.findByRole('heading', { name: 'Dashboard' })
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(within(nav).queryByRole('button', { name: /User Management/ })).toBeNull()
  })

  it('User Management: adds a user with a role (screens are mapped on Team & roles)', async () => {
    const calls = mockApi()
    renderApp()
    signIn()
    fireEvent.click(await screen.findByRole('button', { name: 'Go to dashboard →' }))
    await screen.findByRole('heading', { name: 'Dashboard' })
    const nav = screen.getByRole('navigation', { name: 'Main' })
    fireEvent.click(within(nav).getByRole('button', { name: /User Management/ }))
    fireEvent.click(within(nav).getByRole('link', { name: 'Users' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Add user' }))
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Sam Cashier' } })
    fireEvent.change(screen.getByLabelText('Email or mobile number'), {
      target: { value: 'sam@shop.co.za' },
    })
    fireEvent.change(screen.getByLabelText('Starting password'), { target: { value: 'secret123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cashier' }))
    // Screens are no longer chosen here; they are mapped on Team & roles.
    expect(screen.queryByLabelText('Sales screen')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Create user' }))
    await screen.findByText('Sam Cashier can now sign in')
    const body = calls.bodies['POST /users']
    expect(body.roleId).toBe(2)
  })

  it('Team & roles no longer shows a Manage roles button', async () => {
    const calls = mockApi()
    renderApp()
    signIn()
    fireEvent.click(await screen.findByRole('button', { name: 'Go to dashboard →' }))
    await screen.findByRole('heading', { name: 'Dashboard' })
    const nav = within(screen.getByRole('navigation', { name: 'Main' }))
    fireEvent.click(nav.getByRole('link', { name: 'Team & Roles' }))
    await screen.findByRole('heading', { name: 'Team members' })
    expect(screen.queryByText('Manage roles')).toBeNull()
    expect(screen.queryByText('Manage users')).toBeNull()
    // Screens are mapped to a role right here.
    fireEvent.change(await screen.findByLabelText('Select Role'), { target: { value: '2' } })
    fireEvent.click(screen.getByLabelText('Reports access'))
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }))
    await screen.findByText('Screen mapping saved for Cashier')
    expect(calls).toContain('PUT /roles/2')
    // Switch to a person: their screens load, and a personal change is saved for them only.
    fireEvent.click(screen.getByRole('button', { name: 'Users' }))
    fireEvent.change(await screen.findByLabelText('Select User'), { target: { value: '5' } })
    expect(screen.getByLabelText('Sales access')).toBeChecked() // from the Cashier role
    fireEvent.click(screen.getByLabelText('Reports access')) // extra screen for Sam only
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }))
    await screen.findByText('Screen mapping saved for Sam')
    expect(calls.bodies['PUT /users/5'].grantedScreens).toEqual(['reports'])
  })

  const signInAsPlatformOwner = async () => {
    mockApi({ login: { ...owner, user: { ...owner.user, isPlatformOwner: true } } })
    renderApp()
    signIn()
    return within(await screen.findByRole('navigation', { name: 'Main' }))
  }

  it('gives the platform Owner only Tenant Registration and All Businesses', async () => {
    const nav = await signInAsPlatformOwner()
    expect(nav.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      '/tenant-registration',
      '/tenants',
    ])
    expect(await screen.findByText('Mounika Bakes')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'View Mounika Bakes' }))
    expect(await screen.findByText('m@x.co')).toBeInTheDocument()
  })

  it('asks the platform Owner for a business name when registering a tenant', async () => {
    const nav = await signInAsPlatformOwner()
    fireEvent.click(nav.getByRole('link', { name: 'Tenant Registration' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Register tenant' }))
    expect(await screen.findByText('Enter the business name.')).toBeInTheDocument()
  })

  it('does not show All Businesses to a business owner', async () => {
    mockApi()
    renderApp()
    signIn()
    fireEvent.click(await screen.findByRole('button', { name: 'Go to dashboard →' }))
    await screen.findByRole('heading', { name: 'Dashboard' })
    expect(
      within(screen.getByRole('navigation', { name: 'Main' })).queryByRole('link', {
        name: 'All Businesses',
      }),
    ).toBeNull()
  })

  it('User Management refuses a user with no role', async () => {
    const calls = mockApi()
    renderApp()
    signIn()
    fireEvent.click(await screen.findByRole('button', { name: 'Go to dashboard →' }))
    await screen.findByRole('heading', { name: 'Dashboard' })
    const mainNav = within(screen.getByRole('navigation', { name: 'Main' }))
    fireEvent.click(mainNav.getByRole('button', { name: /User Management/ }))
    fireEvent.click(mainNav.getByRole('link', { name: 'Users' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Add user' }))
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'No Role' } })
    fireEvent.change(screen.getByLabelText('Email or mobile number'), {
      target: { value: 'norole@shop.co.za' },
    })
    fireEvent.change(screen.getByLabelText('Starting password'), { target: { value: 'secret123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create user' }))
    expect(await screen.findByText('Choose a role.')).toBeInTheDocument()
    expect(calls).not.toContain('POST /users')
  })

  it('hides User Management from non-owners', async () => {
    mockApi({ login: cashier })
    renderApp()
    signIn('cashier@shop.co.za')
    await screen.findByRole('heading', { name: 'Dashboard' })
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(within(nav).queryByRole('button', { name: /User Management/ })).toBeNull()
  })

  it('User Management is a dropdown with Roles and Users that opens on its own pages', async () => {
    mockApi()
    renderApp()
    signIn()
    fireEvent.click(await screen.findByRole('button', { name: 'Go to dashboard →' }))
    await screen.findByRole('heading', { name: 'Dashboard' })
    const nav = within(screen.getByRole('navigation', { name: 'Main' }))
    const group = nav.getByRole('button', { name: /User Management/ })
    expect(group).toHaveAttribute('aria-expanded', 'false')
    expect(nav.queryByRole('link', { name: 'Roles' })).toBeNull() // collapsed
    fireEvent.click(group)
    expect(group).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(nav.getByRole('link', { name: 'Users' }))
    expect(await screen.findByRole('heading', { name: 'People' })).toBeInTheDocument()
    expect(nav.getByRole('link', { name: 'Users' })).toHaveAttribute('aria-current', 'page')
    fireEvent.click(nav.getByRole('link', { name: 'Roles' }))
    expect(await screen.findByRole('heading', { name: 'Roles' })).toBeInTheDocument()
  })

  it('asks for the business details after the first sign-in, before loading any data', async () => {
    const login = { token: owner.token, user: { ...owner.user, needsBusiness: true } }
    const calls = mockApi({ login })
    const base = globalThis.fetch
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url, init = {}) => {
        if (new URL(url).pathname !== '/api/auth/business') return base(url, init)
        calls.push(JSON.parse(init.body))
        return new Response(JSON.stringify(owner))
      }),
    )
    renderApp()
    signIn()
    fireEvent.click(await screen.findByRole('button', { name: 'Save and continue' }))
    expect(screen.getByText('Enter your business name.')).toBeInTheDocument()
    expect(calls).not.toContain('GET /customers')

    fireEvent.change(screen.getByLabelText('Business name'), { target: { value: 'Thandi Cakes' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }))
    expect(await screen.findByText(/Let’s get you started/)).toBeInTheDocument()
    expect(calls.find((c) => typeof c === 'object')).toMatchObject({ name: 'Thandi Cakes' })
    expect(calls).toContain('GET /customers')
  })

  it('registers without a business when only other business fields are filled', async () => {
    mockApi()
    const base = globalThis.fetch
    let sent
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url, init = {}) => {
        if (new URL(url).pathname === '/api/auth/register') sent = JSON.parse(init.body)
        return base(url, init)
      }),
    )
    window.history.pushState(null, '', '/register')
    renderApp()
    const type = (label, value) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } })
    type('Full name', 'Thandi Mokoena')
    type('Email address or mobile number', 'thandi@email.co.za')
    type('Password', 'Str0ng!pass')
    type('Confirm password', 'Str0ng!pass')
    type('Business address', 'hyd')
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    await screen.findByRole('heading', { name: 'Check your email' })
    expect(sent).toMatchObject({ businessName: '', businessAddress: '' })
  })

  it('sends the business details with the registration when a business name is given', async () => {
    mockApi()
    const base = globalThis.fetch
    let sent
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url, init = {}) => {
        if (new URL(url).pathname === '/api/auth/register') sent = JSON.parse(init.body)
        return base(url, init)
      }),
    )
    window.history.pushState(null, '', '/register')
    renderApp()
    const type = (label, value) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } })
    type('Full name', 'Thandi Mokoena')
    type('Email address or mobile number', 'thandi@email.co.za')
    type('Password', 'Str0ng!pass')
    type('Confirm password', 'Str0ng!pass')
    type('VAT number', '4123456789')
    type('Business name', 'Thandi Bakes')
    fireEvent.click(screen.getByRole('button', { name: 'Food' }))
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    await screen.findByRole('heading', { name: 'Check your email' })
    expect(sent).toMatchObject({
      businessName: 'Thandi Bakes',
      businessType: 'Food',
      vatNumber: '4123456789',
    })
  })

  it('adds a new quotation item to the products with its price and stock', async () => {
    const calls = mockApi()
    const base = globalThis.fetch
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url, init = {}) => {
        const path = new URL(url).pathname.replace(/^\/api/, '')
        if (init.method !== 'POST' || !['/customers', '/products', '/quotes'].includes(path))
          return base(url, init)
        const sent = JSON.parse(init.body)
        ;(calls.bodies ??= {})[`POST ${path}`] = sent
        return new Response(JSON.stringify({ ...sent, id: 40 }))
      }),
    )
    renderApp()
    signIn()
    await screen.findByRole('button', { name: 'Go to dashboard →' })
    act(() => navigate('/quotes/new'))
    const type = (label, value) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } })
    await screen.findByRole('button', { name: 'Save quote' })
    type('Customer', 'Ben Dube')
    type('Phone number', '082 765 4321')
    type('Email address', 'ben@mail.co.za')
    type('Line 1 description', 'Ribbon')
    type('Line 1 price', '12')
    type('Line 1 stock', '30')
    fireEvent.click(screen.getByRole('button', { name: 'Save quote' }))
    await screen.findByRole('heading', { name: 'Quotes & invoices' })
    expect(calls.bodies['POST /products']).toMatchObject({
      name: 'Ribbon',
      price: 12,
      trackStock: true,
      stock: 30,
    })
  })

  it('uses plain addresses and sends a role away from screens it may not open', async () => {
    mockApi({ login: cashier })
    renderApp()
    signIn('cashier@shop.co.za')
    await screen.findByRole('heading', { name: 'Dashboard' })
    expect(screen.queryByRole('button', { name: 'Go to dashboard →' })).toBeNull() // Setup is the Tenant's
    act(() => navigate('/expenses'))
    await screen.findByRole('heading', { name: 'Dashboard' })
    expect(window.location.pathname).toBe('/dashboard')
    act(() => navigate('/users'))
    expect(window.location.pathname).toBe('/dashboard')
    fireEvent.click(
      within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: /Sales/ }),
    )
    expect(window.location.pathname).toBe('/sales')
    expect(window.location.hash).toBe('')
  })
})
