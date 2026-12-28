import { http } from '@/services/api'

const settingsService = {
  get: () => http.get('/settings'),
  save: (settings) => http.put('/settings', settings),
}

export default settingsService
