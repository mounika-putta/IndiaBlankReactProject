import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'

import { session } from '@/services/api'
import authService from '@/services/authService'

export const loginUser = createAsyncThunk(
  'auth/login',
  async (credentials, { rejectWithValue }) => {
    try {
      return await authService.login(credentials)
    } catch (e) {
      return rejectWithValue({ message: e.message, code: e.code })
    }
  },
)

export const createBusiness = createAsyncThunk(
  'auth/createBusiness',
  async (details, { rejectWithValue }) => {
    try {
      return await authService.createBusiness(details)
    } catch (e) {
      return rejectWithValue({ message: e.message })
    }
  },
)

/** Refresh permissions for a restored session. */
export const refreshSession = createAsyncThunk('auth/me', () => authService.me())

export const logoutUser = createAsyncThunk('auth/logout', () => authService.logout())

const authSlice = createSlice({
  name: 'auth',
  // A signed-in user is restored from the previous visit (the token is validated by refreshSession).
  initialState: {
    user: session.token() ? session.user() : null,
    status: 'idle',
    error: null,
    errorCode: null,
  },
  reducers: {
    /** The API rejected our token (expired or revoked). */
    sessionExpired: (s) => {
      session.clear()
      s.user = null
    },
    clearAuthError: (s) => {
      s.error = null
      s.errorCode = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUser.pending, (s) => {
        s.status = 'loading'
        s.error = null
        s.errorCode = null
      })
      .addCase(loginUser.fulfilled, (s, a) => {
        s.status = 'idle'
        s.user = a.payload
      })
      .addCase(loginUser.rejected, (s, a) => {
        s.status = 'idle'
        s.error = a.payload?.message ?? 'Could not sign in.'
        s.errorCode = a.payload?.code ?? null
      })
      .addCase(createBusiness.fulfilled, (s, a) => {
        s.user = a.payload
      })
      .addCase(refreshSession.fulfilled, (s, a) => {
        s.user = a.payload
      })
      .addCase(logoutUser.fulfilled, (s) => {
        s.user = null
      })
  },
})

export const { sessionExpired, clearAuthError } = authSlice.actions
export default authSlice.reducer
