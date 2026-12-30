import { fireEvent, render, screen, within } from '@testing-library/react'
import { Provider } from 'react-redux'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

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
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url, init = {}) => {
      const path = new URL(url).pathname.replace(/^\/api/, '')
      const method = init.method ?? 'GET'
      calls.push(`${method} ${path}`)
      if (init.body) (calls.bodies ??= {})[`${method} ${path}`] = JSON.parse(init.body)
      const json = (body, status = 200) => new Response(JSON.stringify(body), { status })

      if (path === '/auth/login' && method === 'POST') {
        const { password } = JSON.parse(init.body)
        return password === 'wrongpass'
          ? json({ title: 'That email/mobile number or password is not right.', status: 401 }, 401)
          : json(login)
      }
      if (path === '/auth/me') return json(login.user)
      if (path === '/settings')
        return json({
          productList: true,
          stockCounting: true,
          quotesModule: true,
          business: { name: '' },
        })
      if (path === '/sales') return json(SALES)
      if (path === '/quotes') return json(DOCS)
      if (path === '/roles' && method === 'GET') return json(ROLES)
      if (path === '/users' && method === 'GET')
        return json([
          { id: 1, name: 'Thandi', contact: 'thandi@email.co.za', roleId: 1, role: 'Owner', isActive: true, restrictedScreens: [] },
        ])
      if (path === '/users' && method === 'POST')
        return json({ ...JSON.parse(init.body), id: 20, role: 'Cashier', password: undefined })
      if (path === '/roles' && method === 'POST')
        return json({ ...JSON.parse(init.body), id: 9, people: 0, locked: false })
      if (path.startsWith('/roles/') && method === 'DELETE') return new Response(null, { status: 204 })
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
    window.location.hash = ''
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

  it('validates the registration form (three fields only)', () => {
    mockApi()
    window.location.hash = '#/register'
    renderApp()
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.getByText('Please tell us your name.')).toBeInTheDocument()
    expect(screen.getByText('Use at least 8 characters.')).toBeInTheDocument()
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
    await screen.findByRole('heading', { name: 'Dashboard' })
    const nav = screen.getByRole('navigation', { name: 'Main' })
    fireEvent.click(within(nav).getByRole('link', { name: /Customers/ }))
    await screen.findByText('lindi@mail.co.za')
    const type = (label, value) =>
      fireEvent.change(screen.getByLabelText(label), { target: { value } })

    fireEvent.click(screen.getByRole('button', { name: '+ Add customer' }))
    type('Customer name', 'Someone Else')
    type('Email address (optional)', ' LINDI@mail.co.za ')
    fireEvent.click(screen.getByRole('button', { name: 'Save customer' }))
    expect(screen.getByText('Lindiwe Ndlovu already uses this email address.')).toBeInTheDocument()
    expect(calls).not.toContain('POST /customers')

    window.location.hash = '#/quotes/new'
    await screen.findByRole('button', { name: 'Save quote' })
    type('Customer', 'Ben Dube')
    type('Email address (optional)', 'ben@mail.co.za')
    type('Line 1 description', 'Cake box')
    expect(screen.getByLabelText('Line 1 price')).toHaveValue(45)
    fireEvent.click(screen.getByRole('button', { name: 'Save quote' }))
    await screen.findByText('Quote saved')
    const [customer, quote] = calls.filter((c) => typeof c === 'object')
    expect(customer).toMatchObject({ name: 'Ben Dube', email: 'ben@mail.co.za' })
    expect(quote).toMatchObject({ customerId: 20, customerName: 'Ben Dube' })
  })

  it('opens the full menu from the mobile menu button', async () => {
    mockApi()
    renderApp()
    signIn()
    await screen.findByRole('heading', { name: 'Dashboard' })
    fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
    const menu = screen.getByRole('navigation', { name: 'Menu' })
    expect(within(menu).getByRole('link', { name: /Quotes & Invoices/ })).toBeInTheDocument()
    expect(within(menu).getByRole('link', { name: /Team & Roles/ })).toBeInTheDocument()
  })

  it('shows Role Management to the Owner only and supports add, view, edit and delete', async () => {
    const calls = mockApi()
    renderApp()
    signIn()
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
    fireEvent.click(screen.getByLabelText('Products & stock – add'))
    expect(screen.getByLabelText('Products & stock – view')).toBeChecked() // add implies view
    fireEvent.click(screen.getByRole('button', { name: 'Save role' }))
    await screen.findByText('Role added')
    expect(calls).toContain('POST /roles')
    // Delete.
    vi.stubGlobal('confirm', () => true)
    fireEvent.click(screen.getByRole('button', { name: 'Delete Stock helper role' }))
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

  it('User Management: adds a user with a role and switches one of the role screens off', async () => {
    const calls = mockApi()
    renderApp()
    signIn()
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
    // The Cashier role allows Sales and Customers only; other screens cannot be ticked.
    expect(screen.getByLabelText('Sales screen')).toBeChecked()
    expect(screen.getByLabelText('Dashboard screen')).toBeDisabled()
    fireEvent.click(screen.getByLabelText('Customers screen')) // switch Customers off for this person
    fireEvent.click(screen.getByRole('button', { name: 'Create user' }))
    await screen.findByText('Sam Cashier can now sign in')
    const body = calls.bodies['POST /users']
    expect(body.roleId).toBe(2)
    expect(body.restrictedScreens).toEqual(['customers'])
  })

  it('User Management refuses a user with no role', async () => {
    const calls = mockApi()
    renderApp()
    signIn()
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
})
