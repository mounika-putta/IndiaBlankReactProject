import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'

import settingsService from '@/services/settingsService'
import { showToast } from '@/store/slices/uiSlice'

const defaults = {
  productList: true,
  stockCounting: true,
  stockDeductWhen: 'Saved',
  blockInsufficientStock: false,
  quotesModule: true,
  business: { name: '', type: '', address: '', regNumber: '', vat: '', logo: '' },
}

export const fetchSettings = createAsyncThunk('settings/fetch', () => settingsService.get())

/** Saves module switches (BR-17) and the optional business profile (BR-02). */
export const saveSettings = createAsyncThunk(
  'settings/save',
  async ({ changes, message }, { dispatch, getState, rejectWithValue }) => {
    const current = getState().settings
    const next = { ...current, ...changes }
    let saved
    try {
      saved = await settingsService.save({
        productList: next.productList,
        stockCounting: next.stockCounting,
        stockDeductWhen: next.stockDeductWhen,
        blockInsufficientStock: next.blockInsufficientStock,
        quotesModule: next.quotesModule,
        business: next.business,
      })
    } catch (e) {
      // Field errors are kept for the form; the message still reaches the error toast.
      return rejectWithValue({ message: e.message, errors: e.errors })
    }
    if (message) dispatch(showToast(message))
    return saved
  },
)

const normalise = (s) => ({
  ...defaults,
  ...s,
  business: { ...defaults.business, ...(s.business ?? {}) },
})

const settingsSlice = createSlice({
  name: 'settings',
  initialState: { ...defaults, loaded: false },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchSettings.fulfilled, (s, a) => ({ ...normalise(a.payload), loaded: true }))
      .addCase(saveSettings.pending, (s) => {
        s.saving = true
      })
      .addCase(saveSettings.rejected, (s) => {
        s.saving = false
      })
      .addCase(saveSettings.fulfilled, (s, a) => ({ ...normalise(a.payload), loaded: true }))
  },
})

export default settingsSlice.reducer
