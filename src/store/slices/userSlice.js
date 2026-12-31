import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'

import { upsert } from '@/services/api'
import userService from '@/services/userService'
import { showToast } from '@/store/slices/uiSlice'

export const fetchUsers = createAsyncThunk('user/fetch', () => userService.getAll())

export const saveUser = createAsyncThunk('user/save', async ({ item, message }, { dispatch }) => {
  const saved = await userService.save(item)
  dispatch(showToast(message ?? 'Saved'))
  return saved
})

export const fetchAudit = createAsyncThunk('user/audit', () => userService.audit())

const userSlice = createSlice({
  name: 'user',
  initialState: { items: [], audit: [], status: 'idle' },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchUsers.pending, (s) => {
        s.status = 'loading'
      })
      .addCase(fetchUsers.rejected, (s) => {
        s.status = 'ready'
      })
      .addCase(fetchUsers.fulfilled, (s, a) => {
        s.items = a.payload
        s.status = 'ready'
      })
      .addCase(saveUser.fulfilled, (s, a) => {
        s.items = upsert(s.items, a.payload)
      })
      .addCase(fetchAudit.fulfilled, (s, a) => {
        s.audit = a.payload
      })
  },
})

export default userSlice.reducer
