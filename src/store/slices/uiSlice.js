import { createSlice } from '@reduxjs/toolkit'

/** Toasts: confirmation messages after saving, and errors from any failed API call. */
const uiSlice = createSlice({
  name: 'ui',
  initialState: { toast: null, toastTone: 'success' },
  reducers: {
    showToast: (s, a) => {
      s.toast = a.payload
      s.toastTone = 'success'
    },
    clearToast: (s) => {
      s.toast = null
    },
  },
  extraReducers: (builder) => {
    // Any rejected thunk shows its message, except sign-in/registration which show errors inline.
    builder.addMatcher(
      (a) => a.type.endsWith('/rejected') && !a.type.startsWith('auth/') && !a.meta?.condition,
      (s, a) => {
        s.toast =
          a.payload?.message ?? a.error?.message ?? 'Something went wrong. Please try again.'
        s.toastTone = 'error'
      },
    )
  },
})

export const { showToast, clearToast } = uiSlice.actions
export default uiSlice.reducer
