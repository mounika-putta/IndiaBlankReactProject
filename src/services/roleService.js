import { http, saveTo } from '@/services/api'

const roleService = {
  getAll: () => http.get('/roles'),
  save: (item) => saveTo('/roles', item),
  remove: (id) => http.delete(`/roles/${id}`),
}

export default roleService
