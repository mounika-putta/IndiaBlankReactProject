import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'

import { upsert } from '@/services/api'
import quoteService from '@/services/quoteService'
import { fetchProducts } from '@/store/slices/productSlice'
import { fetchSales } from '@/store/slices/saleSlice'
import { showToast } from '@/store/slices/uiSlice'

export const fetchQuotes = createAsyncThunk('quote/fetch', () => quoteService.getAll())

/** Paying a document moves stock and can mark its sale paid on the server, so reload both. */
const refreshStockAndSales = (dispatch, getState) => {
  const permissions = getState().auth.user?.permissions
  if (permissions?.products?.view) dispatch(fetchProducts())
  if (permissions?.sales?.view) dispatch(fetchSales())
}

/** Create or update. Items without a numeric id are created on the server. */
export const saveQuote = createAsyncThunk(
  'quote/save',
  async ({ item, message }, { dispatch, getState }) => {
    const saved = await quoteService.save(item)
    dispatch(showToast(message ?? 'Saved'))
    if (saved.type !== 'Quote') refreshStockAndSales(dispatch, getState)
    return saved
  },
)

export const removeQuote = createAsyncThunk(
  'quote/remove',
  async ({ id, message }, { dispatch }) => {
    await quoteService.remove(id)
    dispatch(showToast(message ?? 'Deleted'))
    return id
  },
)

export const convertQuoteToSale = createAsyncThunk(
  'quote/convertToSale',
  async (id, { dispatch, getState }) => {
    const saved = await quoteService.convertToSale(id)
    dispatch(showToast('Quote accepted and converted to a sale'))
    await dispatch(fetchSales()) // the new sale is not in the sales list yet
    if (getState().auth.user?.permissions?.products?.view) dispatch(fetchProducts())
    return saved
  },
)

export const convertQuoteToInvoice = createAsyncThunk(
  'quote/convertToInvoice',
  async (id, { dispatch }) => {
    const saved = await quoteService.convertToInvoice(id)
    dispatch(showToast('Invoice created'))
    return saved
  },
)

/** Money received against an invoice; the API moves the status to Part paid / Paid. */
export const recordInvoicePayment = createAsyncThunk(
  'quote/recordPayment',
  async ({ id, amount }, { dispatch, getState }) => {
    const saved = await quoteService.recordPayment(id, amount)
    dispatch(
      showToast(saved.status === 'Paid' ? 'Payment recorded – invoice paid' : 'Payment recorded'),
    )
    refreshStockAndSales(dispatch, getState)
    return saved
  },
)

const quoteSlice = createSlice({
  name: 'quote',
  initialState: { items: [], status: 'idle' },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchQuotes.pending, (s) => {
        s.status = 'loading'
      })
      .addCase(fetchQuotes.rejected, (s) => {
        s.status = 'failed'
      })
      .addCase(fetchQuotes.fulfilled, (s, a) => {
        s.items = a.payload
        s.status = 'ready'
      })
      .addCase(saveQuote.fulfilled, (s, a) => {
        s.items = upsert(s.items, a.payload)
      })
      .addCase(removeQuote.fulfilled, (s, a) => {
        s.items = s.items.filter((x) => x.id !== a.payload)
      })
      .addCase(convertQuoteToSale.fulfilled, (s, a) => {
        s.items = upsert(s.items, a.payload)
      })
      .addCase(convertQuoteToInvoice.fulfilled, (s, a) => {
        s.items = upsert(s.items, a.payload)
      })
      .addCase(recordInvoicePayment.fulfilled, (s, a) => {
        s.items = upsert(s.items, a.payload)
      })
  },
})

export default quoteSlice.reducer
