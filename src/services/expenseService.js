import { http, saveTo } from '@/services/api'

const expenseService = {
  getAll: () => http.get('/expenses'),
  save: (item) => saveTo('/expenses', item),
  remove: (id) => http.delete(`/expenses/${id}`),
  attachment: (id, attachmentId) => http.blob(`/expenses/${id}/attachments/${attachmentId}`),
  history: (id) => http.get(`/expenses/${id}/history`),
}

export default expenseService
