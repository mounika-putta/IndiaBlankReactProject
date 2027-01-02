/**
 * HTTP client for the SMME API (D:\SMME_PROJECT\SMME_API).
 * Every service in this folder goes through `http`, so the base URL, the JWT and
 * error handling live in one place.
 */
const BASE_URL = (import.meta.env.VITE_API_URL ?? 'https://localhost:7056/api').replace(/\/$/, '')

const TOKEN_KEY = 'smme.token'
const USER_KEY = 'smme.user'

export const session = {
  token: () => localStorage.getItem(TOKEN_KEY),
  user: () => {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) ?? 'null')
    } catch {
      return null
    }
  },
  save: (token, user) => {
    localStorage.setItem(TOKEN_KEY, token)
    localStorage.setItem(USER_KEY, JSON.stringify(user))
  },
  saveUser: (user) => localStorage.setItem(USER_KEY, JSON.stringify(user)),
  clear: () => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
  },
}

/** Fired when the API says the token is no longer valid, so the app can sign the user out. */
export const UNAUTHORIZED_EVENT = 'smme:unauthorized'

export class ApiError extends Error {
  constructor(message, status, body) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = body?.code
    this.errors = body?.errors // { field: [messages] }
  }
}

const messageFrom = (body, status) => {
  if (body?.errors) return Object.values(body.errors).flat().join(' ') // ASP.NET validation errors
  if (body?.detail || body?.title) return body.detail ?? body.title
  if (status === 403) return "You don't have access to this section."
  if (status === 401) return 'Please sign in again.'
  return 'Something went wrong. Please try again.'
}

let inFlight = 0
const listeners = new Set()
const countRequest = (change) => {
  inFlight += change
  listeners.forEach((notify) => notify())
}
/** Lets the app show that something is being loaded or saved. */
export const pendingRequests = {
  any: () => inFlight > 0,
  subscribe: (notify) => {
    listeners.add(notify)
    return () => listeners.delete(notify)
  },
}

async function request(...args) {
  countRequest(1)
  try {
    return await send(...args)
  } finally {
    countRequest(-1)
  }
}

async function send(method, path, body, { auth = true, asBlob = false } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = session.token()
  if (auth && token) headers.Authorization = `Bearer ${token}`

  let response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(
      'Cannot reach the server. Check your connection and that the API is running.',
      0,
    )
  }

  if (response.status === 204) return null
  if (asBlob && response.ok) return response.blob()
  const text = await response.text()
  const data = text ? JSON.parse(text) : null

  if (!response.ok) {
    // An expired token on a normal call signs the user out; a wrong password on login must not.
    if (response.status === 401 && auth && token)
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
    throw new ApiError(messageFrom(data, response.status), response.status, data)
  }
  return data
}

export const http = {
  get: (path, opts) => request('GET', path, undefined, opts),
  blob: (path) => request('GET', path, undefined, { asBlob: true }),
  post: (path, body, opts) => request('POST', path, body ?? {}, opts),
  put: (path, body, opts) => request('PUT', path, body, opts),
  delete: (path, opts) => request('DELETE', path, undefined, opts),
}

/** New records get a temporary string id in the UI; saved ones have the numeric id from the API. */
export const isNew = (item) => typeof item.id !== 'number'

/** Create (POST) or update (PUT) depending on whether the item has been saved before. */
export const saveTo = (path, item) => {
  if (isNew(item)) {
    const { id: _tempId, ...payload } = item
    return http.post(path, payload)
  }
  return http.put(`${path}/${item.id}`, item)
}

/** Insert-or-replace by id; new items go to the top of the list. */
export const upsert = (list, item) =>
  list.some((x) => x.id === item.id)
    ? list.map((x) => (x.id === item.id ? item : x))
    : [item, ...list]
