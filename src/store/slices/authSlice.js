import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'

import { session } from '@/services/api'
import authService from '@/services/authService'

export const loginUser = createAsyncThunk(
  'auth/login',
  async (credentials, { rejectWithValue }) => {
    try {
      return await authService.login(credentials)
    } catch (e) {
      return rejectWithValue(e.message)
    }
  },
)

export const registerUser = createAsyncThunk(
  'auth/register',
  async (details, { rejectWithValue }) => {
    try {
      return await authService.register(details)
    } catch (e) {
      return rejectWithValue(e.message)
    }
  },
)

/** Refresh permissions for a restored session. */
export const refreshSession = createAsyncThunk('auth/me', () => authService.me())

export const logoutUser = createAsyncThunk('auth/logout', () => authService.logout())

const authSlice = createSlice({
  name: 'auth',
  // A signed-in user is restored from the previous visit (the token is validated by refreshSession).
  initialState: { user: session.token() ? session.user() : null, status: 'idle', error: null },
  reducers: {
    /** The API rejected our token (expired or revoked). */
    sessionExpired: (s) => {
      session.clear()
      s.user = null
    },
    clearAuthError: (s) => {
      s.error = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUser.pending, (s) => {
        s.status = 'loading'
        s.error = null
      })
      .addCase(loginUser.fulfilled, (s, a) => {
        s.status = 'idle'
        s.user = a.payload
      })
      .addCase(loginUser.rejected, (s, a) => {
        s.status = 'idle'
        s.error = a.payload ?? 'Could not sign in.'
      })
      .addCase(registerUser.pending, (s) => {
        s.status = 'loading'
        s.error = null
      })
      .addCase(registerUser.fulfilled, (s, a) => {
        s.status = 'idle'
        s.user = a.payload
      })
      .addCase(registerUser.rejected, (s, a) => {
        s.status = 'idle'
        s.error = a.payload ?? 'Could not create your account.'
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
