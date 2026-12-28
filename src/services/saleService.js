import { http, saveTo } from '@/services/api'

const saleService = {
  getAll: () => http.get('/sales'),
  save: (item) => saveTo('/sales', item),
  remove: (id) => http.delete(`/sales/${id}`),
}

export default saleService
