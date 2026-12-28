import { http, saveTo } from '@/services/api'

const expenseService = {
  getAll: () => http.get('/expenses'),
  save: (item) => saveTo('/expenses', item),
  remove: (id) => http.delete(`/expenses/${id}`),
}

export default expenseService
