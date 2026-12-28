import { http, saveTo } from '@/services/api'

const incomeService = {
  getAll: () => http.get('/income'),
  save: (item) => saveTo('/income', item),
  remove: (id) => http.delete(`/income/${id}`),
}

export default incomeService
