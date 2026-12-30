import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'

import { upsert } from '@/services/api'
import quoteService from '@/services/quoteService'
import { fetchSales } from '@/store/slices/saleSlice'
import { showToast } from '@/store/slices/uiSlice'

export const fetchQuotes = createAsyncThunk('quote/fetch', () => quoteService.getAll())

/** Create or update. Items without a numeric id are created on the server. */
export const saveQuote = createAsyncThunk('quote/save', async ({ item, message }, { dispatch }) => {
  const saved = await quoteService.save(item)
  dispatch(showToast(message ?? 'Saved'))
  return saved
})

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
  async (id, { dispatch }) => {
    const saved = await quoteService.convertToSale(id)
    dispatch(showToast('Quote accepted and converted to a sale'))
    await dispatch(fetchSales()) // the new sale is not in the sales list yet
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
  async ({ id, amount }, { dispatch }) => {
    const saved = await quoteService.recordPayment(id, amount)
    dispatch(
      showToast(saved.status === 'Paid' ? 'Payment recorded – invoice paid' : 'Payment recorded'),
    )
    return saved
  },
)

const quoteSlice = createSlice({
  name: 'quote',
  initialState: { items: [], status: 'idle' },
  reducers: {},
  extraReducers: (builder) => {
    builder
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
