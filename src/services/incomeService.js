import { http, saveTo } from '@/services/api'

// Names used by earlier versions of the app, shown under their current names.
const RENAMED = { Delivery: 'Delivery fee', Other: 'Other income' }
const current = (entry) => ({ ...entry, category: RENAMED[entry.category] ?? entry.category })

const incomeService = {
  getAll: async () => (await http.get('/income')).map(current),
  save: async (item) => current(await saveTo('/income', item)),
  remove: (id) => http.delete(`/income/${id}`),
  attachment: (id, attachmentId) => http.blob(`/income/${id}/attachments/${attachmentId}`),
  history: (id) => http.get(`/income/${id}/history`),
}

export default incomeService
