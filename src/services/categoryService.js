import { http, saveTo } from '@/services/api'

const categoryService = {
  getAll: () => http.get('/categories'),
  save: (item) => saveTo('/categories', item),
  remove: (id) => http.delete(`/categories/${id}`),
}

export default categoryService
