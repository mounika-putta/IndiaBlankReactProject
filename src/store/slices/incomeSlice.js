import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'

import { upsert } from '@/services/api'
import incomeService from '@/services/incomeService'
import { showToast } from '@/store/slices/uiSlice'

export const fetchIncome = createAsyncThunk('income/fetch', () => incomeService.getAll())

/** Create or update. Items without a numeric id are created on the server. */
export const saveIncome = createAsyncThunk(
  'income/save',
  async ({ item, message }, { dispatch }) => {
    const saved = await incomeService.save(item)
    dispatch(showToast(message ?? 'Saved'))
    return saved
  },
)

export const removeIncome = createAsyncThunk(
  'income/remove',
  async ({ id, message }, { dispatch }) => {
    await incomeService.remove(id)
    dispatch(showToast(message ?? 'Deleted'))
    return id
  },
)

const incomeSlice = createSlice({
  name: 'income',
  initialState: { items: [], status: 'idle' },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchIncome.pending, (s) => {
        s.status = 'loading'
      })
      .addCase(fetchIncome.rejected, (s) => {
        s.status = 'failed'
      })
      .addCase(fetchIncome.fulfilled, (s, a) => {
        s.items = a.payload
        s.status = 'ready'
      })
      .addCase(saveIncome.fulfilled, (s, a) => {
        s.items = upsert(s.items, a.payload)
      })
      .addCase(removeIncome.fulfilled, (s, a) => {
        s.items = s.items.filter((x) => x.id !== a.payload)
      })
  },
})

export default incomeSlice.reducer
