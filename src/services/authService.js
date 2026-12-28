import { http, session } from '@/services/api'

const authService = {
  /** Contact is an email address or mobile number. */
  async login({ contact, password }) {
    const { token, user } = await http.post('/auth/login', { contact, password }, { auth: false })
    session.save(token, user)
    return user
  },

  async register({ name, contact, password }) {
    const { token, user } = await http.post(
      '/auth/register',
      { name, contact, password },
      { auth: false },
    )
    session.save(token, user)
    return user
  },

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
