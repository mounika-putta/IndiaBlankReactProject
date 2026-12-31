import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'

import { upsert } from '@/services/api'
import saleService from '@/services/saleService'
import { fetchProducts } from '@/store/slices/productSlice'
import { showToast } from '@/store/slices/uiSlice'

export const fetchSales = createAsyncThunk('sale/fetch', () => saleService.getAll())

/** Sales move stock on the server, so reload the quantities for people who may see them. */
const refreshStock = (dispatch, getState) => {
  if (getState().auth.user?.permissions?.products?.view) dispatch(fetchProducts())
}

/** Create or update. Items without a numeric id are created on the server. */
export const saveSale = createAsyncThunk(
  'sale/save',
  async ({ item, message }, { dispatch, getState }) => {
    const saved = await saleService.save(item)
    dispatch(showToast(message ?? 'Saved'))
    refreshStock(dispatch, getState)
    return saved
  },
)

export const removeSale = createAsyncThunk(
  'sale/remove',
  async ({ id, message }, { dispatch, getState }) => {
    await saleService.remove(id)
    dispatch(showToast(message ?? 'Deleted'))
    refreshStock(dispatch, getState)
    return id
  },
)

const saleSlice = createSlice({
  name: 'sale',
  initialState: { items: [], status: 'idle' },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchSales.pending, (s) => {
        s.status = 'loading'
      })
      .addCase(fetchSales.rejected, (s) => {
        s.status = 'failed'
      })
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
