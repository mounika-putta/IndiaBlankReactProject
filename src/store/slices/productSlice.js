import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'

import { upsert } from '@/services/api'
import productService from '@/services/productService'
import { showToast } from '@/store/slices/uiSlice'

export const fetchProducts = createAsyncThunk('product/fetch', () => productService.getAll())

/** Create or update. Items without a numeric id are created on the server. */
export const saveProduct = createAsyncThunk(
  'product/save',
  async ({ item, message }, { dispatch }) => {
    const saved = await productService.save(item)
    dispatch(showToast(message ?? 'Saved'))
    return saved
  },
)

export const removeProduct = createAsyncThunk(
  'product/remove',
  async ({ id, message }, { dispatch }) => {
    await productService.remove(id)
    dispatch(showToast(message ?? 'Deleted'))
    return id
  },
)

/** Increase (positive) or decrease (negative) stock; the API records it as a stock movement. */
export const adjustProductStock = createAsyncThunk(
  'product/adjustStock',
  async ({ id, change, reason }, { dispatch }) => {
    const saved = await productService.adjustStock(id, change, reason)
    dispatch(showToast('Stock updated'))
    return saved
  },
)

const productSlice = createSlice({
  name: 'product',
  initialState: { items: [], status: 'idle' },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchProducts.pending, (s) => {
        s.status = 'loading'
      })
      .addCase(fetchProducts.rejected, (s) => {
        s.status = 'failed'
      })
      .addCase(fetchProducts.fulfilled, (s, a) => {
        s.items = a.payload
        s.status = 'ready'
      })
      .addCase(saveProduct.fulfilled, (s, a) => {
        s.items = upsert(s.items, a.payload)
      })
      .addCase(removeProduct.fulfilled, (s, a) => {
        s.items = s.items.filter((x) => x.id !== a.payload)
      })
      .addCase(adjustProductStock.fulfilled, (s, a) => {
        s.items = upsert(s.items, a.payload)
      })
  },
})

export default productSlice.reducer
