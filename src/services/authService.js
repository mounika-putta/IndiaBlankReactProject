import { http, session } from '@/services/api'

const authService = {
  /** Contact is an email address or mobile number. */
  async login({ contact, password }) {
    const { token, user } = await http.post('/auth/login', { contact, password }, { auth: false })
    session.save(token, user)
    return user
  },

  /** Saves the business details entered after the first sign-in; the new token names the business. */
  async createBusiness(details) {
    const { token, user } = await http.post('/auth/business', details)
    session.save(token, user)
    return user
  },

  /** Creates an inactive account; the user signs in after opening the emailed activation link. */
  register: (details) => http.post('/auth/register', details, { auth: false }),

  activate: (token) => http.post('/auth/activate', { token }, { auth: false }),

  resendActivation: (contact) => http.post('/auth/resend-activation', { contact }, { auth: false }),

  async updateProfile(details) {
    const user = await http.put('/auth/profile', details)
    session.saveUser(user)
    return user
  },

  /** Other sessions are signed out; this one continues with the new token. */
  async changePassword(details) {
    const { token, user } = await http.post('/auth/change-password', details)
    session.save(token, user)
  },

  forgotPassword: (contact) => http.post('/auth/forgot-password', { contact }, { auth: false }),

  verifyResetToken: (token) => http.post('/auth/verify-reset-token', { token }, { auth: false }),

  resetPassword: (details) => http.post('/auth/reset-password', details, { auth: false }),

  /** Refreshes the signed-in user and their permissions (they may have changed since last visit). */
  async me() {
    const user = await http.get('/auth/me')
    session.saveUser(user)
    return user
  },

  async logout() {
    session.clear()
  },
}

export default authService
