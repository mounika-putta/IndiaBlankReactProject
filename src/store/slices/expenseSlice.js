import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'

import { upsert } from '@/services/api'
import expenseService from '@/services/expenseService'
import { showToast } from '@/store/slices/uiSlice'

export const fetchExpenses = createAsyncThunk('expense/fetch', () => expenseService.getAll())

/** Create or update. Items without a numeric id are created on the server. */
export const saveExpense = createAsyncThunk(
  'expense/save',
  async ({ item, message }, { dispatch }) => {
    const saved = await expenseService.save(item)
    dispatch(showToast(message ?? 'Saved'))
    return saved
  },
)

export const removeExpense = createAsyncThunk(
  'expense/remove',
  async ({ id, message }, { dispatch }) => {
    await expenseService.remove(id)
    dispatch(showToast(message ?? 'Deleted'))
    return id
  },
)

const expenseSlice = createSlice({
  name: 'expense',
  initialState: { items: [], status: 'idle' },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchExpenses.pending, (s) => {
        s.status = 'loading'
      })
      .addCase(fetchExpenses.rejected, (s) => {
        s.status = 'failed'
      })
      .addCase(fetchExpenses.fulfilled, (s, a) => {
        s.items = a.payload
        s.status = 'ready'
      })
      .addCase(saveExpense.fulfilled, (s, a) => {
        s.items = upsert(s.items, a.payload)
      })
      .addCase(removeExpense.fulfilled, (s, a) => {
        s.items = s.items.filter((x) => x.id !== a.payload)
      })
  },
})

export default expenseSlice.reducer
