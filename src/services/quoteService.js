import { http, saveTo } from '@/services/api'

const quoteService = {
  getAll: () => http.get('/quotes'),
  save: (item) => saveTo('/quotes', item),
  remove: (id) => http.delete(`/quotes/${id}`),
  convertToSale: (id) => http.post(`/quotes/${id}/convert-to-sale`),
  convertToInvoice: (id) => http.post(`/quotes/${id}/convert-to-invoice`),
  recordPayment: (id, amount) => http.post(`/quotes/${id}/payments`, { amount }),
}

export default quoteService
