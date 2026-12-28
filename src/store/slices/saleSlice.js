import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'

import { upsert } from '@/services/api'
import saleService from '@/services/saleService'
import { showToast } from '@/store/slices/uiSlice'

export const fetchSales = createAsyncThunk('sale/fetch', () => saleService.getAll())

/** Create or update. Items without a numeric id are created on the server. */
export const saveSale = createAsyncThunk('sale/save', async ({ item, message }, { dispatch }) => {
  const saved = await saleService.save(item)
  dispatch(showToast(message ?? 'Saved'))
  return saved
})

export const removeSale = createAsyncThunk('sale/remove', async ({ id, message }, { dispatch }) => {
  await saleService.remove(id)
  dispatch(showToast(message ?? 'Deleted'))
  return id
})

const saleSlice = createSlice({
  name: 'sale',
  initialState: { items: [], status: 'idle' },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchSales.fulfilled, (s, a) => {
        s.items = a.payload
        s.status = 'ready'
      })
      .addCase(saveSale.fulfilled, (s, a) => {
        s.items = upsert(s.items, a.payload)
      })
      .addCase(removeSale.fulfilled, (s, a) => {
        s.items = s.items.filter((x) => x.id !== a.payload)
      })
  },
})

export default saleSlice.reducer
