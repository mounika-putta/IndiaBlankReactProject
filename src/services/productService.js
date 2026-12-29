import { http, saveTo } from '@/services/api'

const productService = {
  getAll: () => http.get('/products'),
  save: (item) => saveTo('/products', item),
  remove: (id) => http.delete(`/products/${id}`),
  adjustStock: (id, change, reason) => http.post(`/products/${id}/stock`, { change, reason }),
  movements: (id) => http.get(`/products/${id}/movements`),
}

export default productService
