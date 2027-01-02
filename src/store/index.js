import { combineReducers, configureStore } from '@reduxjs/toolkit'

import auth, { logoutUser, sessionExpired } from '@/store/slices/authSlice'
import categories from '@/store/slices/categorySlice'
import customers from '@/store/slices/customerSlice'
import expenses from '@/store/slices/expenseSlice'
import income from '@/store/slices/incomeSlice'
import products from '@/store/slices/productSlice'
import quotes from '@/store/slices/quoteSlice'
import roles from '@/store/slices/roleSlice'
import sales from '@/store/slices/saleSlice'
import settings from '@/store/slices/settingsSlice'
import ui from '@/store/slices/uiSlice'
import users from '@/store/slices/userSlice'

const appReducer = combineReducers({
  auth,
  categories,
  customers,
  products,
  sales,
  income,
  expenses,
  quotes,
  roles,
  users,
  settings,
  ui,
})

/** On sign-out (or an expired session) every slice resets so no business data stays in memory. */
const rootReducer = (state, action) => {
  if (logoutUser.fulfilled.match(action) || sessionExpired.match(action)) {
    const { ui: keep } = state ?? {}
    return appReducer({ ui: keep }, action)
  }
  return appReducer(state, action)
}

export const makeStore = () => configureStore({ reducer: rootReducer })

export const store = makeStore()
