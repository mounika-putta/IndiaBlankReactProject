/** Field rules for registration and business details. The API enforces the same ones (RegistrationRules.cs). */
export const BUSINESS_TYPES = ['Retail', 'Services', 'Beauty', 'Food', 'Online store', 'Other']
export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp']
export const MAX_LOGO_BYTES = 2 * 1024 * 1024
export const PASSWORD_HINT =
  'At least 8 characters with upper and lower case, a number and a symbol.'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE = /^\+?[\d\s-]+$/

export const isEmail = (v) => v.trim().length <= 200 && EMAIL.test(v.trim())
export const isPhone = (v) => {
  const digits = v.replace(/\D/g, '').length
  return PHONE.test(v.trim()) && digits >= 9 && digits <= 15
}

export const rules = {
  name: (v) => {
    const t = v.trim()
    if (!t) return 'Please enter your full name.'
    if (t.length < 2 || !/\p{L}/u.test(t)) return 'Enter your full name using letters.'
    if (t.length > 200) return 'Full name must be 200 characters or fewer.'
  },
  contact: (v) => {
    if (!v.trim()) return 'Please enter your email address or mobile number.'
    if (!isEmail(v) && !isPhone(v)) return 'Enter a valid email address or mobile number.'
  },
  email: (v) => {
    if (!v.trim()) return 'Please enter an email address so we can send your activation link.'
    if (!isEmail(v)) return 'Enter a valid email address.'
  },
  password: (v) => {
    if (!v) return 'Please enter a password.'
    if (v.length > 100) return 'Password must be 100 characters or fewer.'
    if (
      v.length < 8 ||
      !/\p{Lu}/u.test(v) ||
      !/\p{Ll}/u.test(v) ||
      !/\d/.test(v) ||
      !/[^\p{L}\p{N}]/u.test(v)
    )
      return 'Use at least 8 characters with an upper-case letter, a lower-case letter, a number and a symbol.'
  },
  businessName: (v) => {
    if (v.trim().length > 200) return 'Business name must be 200 characters or fewer.'
  },
  address: (v) => {
    if (v.trim().length > 500) return 'Business address must be 500 characters or fewer.'
  },
  regNumber: (v) => {
    if (v.trim() && !/^[A-Za-z0-9/\- ]{5,30}$/.test(v.trim()))
      return 'Use 5 to 30 letters, numbers, spaces, / or - (for example 2024/123456/07).'
  },
  vat: (v) => {
    if (v.trim() && !/^[A-Za-z0-9]{8,15}$/.test(v.trim()))
      return 'A VAT number has 8 to 15 letters or numbers, without spaces.'
  },
}

export const confirmError = (password, confirmation) => {
  if (!confirmation) return 'Please confirm your password.'
  if (confirmation !== password) return 'The passwords do not match.'
}

/** A saved customer needs a mobile number and an email address. Returns only the problems. */
export const contactErrors = (phone = '', email = '') => {
  const errors = {}
  if (!phone.trim()) errors.phone = 'Enter a mobile number.'
  else if (!isPhone(phone)) errors.phone = 'Enter a valid mobile number (9 to 15 digits).'
  if (!email.trim()) errors.email = 'Enter an email address.'
  else if (!isEmail(email)) errors.email = 'Enter a valid email address.'
  return errors
}

/** Runs the named rules over `values` and returns only the failures. */
export const validate = (values, fields) =>
  Object.fromEntries(
    fields.map((f) => [f, rules[f](values[f] ?? '')]).filter(([, message]) => message),
  )

export const logoError = (file) => {
  if (!LOGO_TYPES.includes(file.type)) return 'The logo must be a PNG, JPG or WEBP image.'
  if (file.size > MAX_LOGO_BYTES) return 'The logo must be 2 MB or smaller.'
}

/** Turns the API's { field: [messages] } into { field: message }. */
export const fieldErrors = (errors) =>
  Object.fromEntries(Object.entries(errors ?? {}).map(([k, v]) => [k, [v].flat()[0]]))
