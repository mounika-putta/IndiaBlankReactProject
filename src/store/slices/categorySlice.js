import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'

import { upsert } from '@/services/api'
import categoryService from '@/services/categoryService'
import { showToast } from '@/store/slices/uiSlice'

export const fetchCategories = createAsyncThunk('category/fetch', () => categoryService.getAll())

export const saveCategory = createAsyncThunk('category/save', async (item, { dispatch }) => {
  const saved = await categoryService.save(item)
  dispatch(showToast('Category saved'))
  return saved
})

export const removeCategory = createAsyncThunk('category/remove', async (id, { dispatch }) => {
  await categoryService.remove(id)
  dispatch(showToast('Category deleted'))
  return id
})

const byName = (a, b) => a.name.localeCompare(b.name)

const categorySlice = createSlice({
  name: 'category',
  initialState: { items: [], status: 'idle' },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchCategories.pending, (s) => {
        s.status = 'loading'
      })
      .addCase(fetchCategories.rejected, (s) => {
        s.status = 'failed'
      })
      .addCase(fetchCategories.fulfilled, (s, a) => {
        s.items = a.payload
        s.status = 'ready'
      })
      .addCase(saveCategory.fulfilled, (s, a) => {
        s.items = upsert(s.items, a.payload).sort(byName)
      })
      .addCase(removeCategory.fulfilled, (s, a) => {
        s.items = s.items.filter((x) => x.id !== a.payload)
      })
  },
})

export default categorySlice.reducer
