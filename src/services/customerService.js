import { http, saveTo } from '@/services/api'

const customerService = {
  getAll: () => http.get('/customers'),
  save: (item) => saveTo('/customers', item),
  remove: (id) => http.delete(`/customers/${id}`),
}

export default customerService
