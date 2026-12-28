import { http, saveTo } from '@/services/api'

/** Team members (users) and the activity history for the workspace. */
const userService = {
  getAll: () => http.get('/users'),
  save: (user) => saveTo('/users', user),
  audit: () => http.get('/audit'),
}

export default userService
