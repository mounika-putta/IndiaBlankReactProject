import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'

import { upsert } from '@/services/api'
import customerService from '@/services/customerService'
import { showToast } from '@/store/slices/uiSlice'

export const fetchCustomers = createAsyncThunk('customer/fetch', () => customerService.getAll())

/** Create or update. Items without a numeric id are created on the server. */
export const saveCustomer = createAsyncThunk(
  'customer/save',
  async ({ item, message }, { dispatch }) => {
    const saved = await customerService.save(item)
    dispatch(showToast(message ?? 'Saved'))
    return saved
  },
)

export const removeCustomer = createAsyncThunk(
  'customer/remove',
  async ({ id, message }, { dispatch }) => {
    await customerService.remove(id)
    dispatch(showToast(message ?? 'Deleted'))
    return id
  },
)

const customerSlice = createSlice({
  name: 'customer',
  initialState: { items: [], status: 'idle' },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchCustomers.pending, (s) => {
        s.status = 'loading'
      })
      .addCase(fetchCustomers.rejected, (s) => {
        s.status = 'failed'
      })
      .addCase(fetchCustomers.fulfilled, (s, a) => {
        s.items = a.payload
        s.status = 'ready'
      })
      .addCase(saveCustomer.fulfilled, (s, a) => {
        s.items = upsert(s.items, a.payload)
      })
      .addCase(removeCustomer.fulfilled, (s, a) => {
        s.items = s.items.filter((x) => x.id !== a.payload)
      })
  },
})

export default customerSlice.reducer
