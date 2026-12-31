import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'

import { upsert } from '@/services/api'
import roleService from '@/services/roleService'
import { showToast } from '@/store/slices/uiSlice'

export const fetchRoles = createAsyncThunk('role/fetch', () => roleService.getAll())

/** Create or update. Items without a numeric id are created on the server. */
export const saveRole = createAsyncThunk('role/save', async ({ item, message }, { dispatch }) => {
  const saved = await roleService.save(item)
  dispatch(showToast(message ?? 'Saved'))
  return saved
})

export const removeRole = createAsyncThunk('role/remove', async ({ id, message }, { dispatch }) => {
  await roleService.remove(id)
  dispatch(showToast(message ?? 'Deleted'))
  return id
})

const roleSlice = createSlice({
  name: 'role',
  initialState: { items: [], status: 'idle' },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchRoles.pending, (s) => {
        s.status = 'loading'
      })
      .addCase(fetchRoles.rejected, (s) => {
        s.status = 'ready'
      })
      .addCase(fetchRoles.fulfilled, (s, a) => {
        s.items = a.payload
        s.status = 'ready'
      })
      .addCase(saveRole.fulfilled, (s, a) => {
        s.items = upsert(s.items, a.payload)
      })
      .addCase(removeRole.fulfilled, (s, a) => {
        s.items = s.items.filter((x) => x.id !== a.payload)
      })
  },
})

export default roleSlice.reducer
