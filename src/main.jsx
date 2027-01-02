import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'

import App from '@/app/App'
import RequestBar from '@/components/RequestBar'
import { store } from '@/store/index'
import '@/styles/global.css'

const rootElement = document.getElementById('root')

if (!rootElement) {
  throw new Error('Root element #root not found in index.html')
}

createRoot(rootElement).render(
  <StrictMode>
    <Provider store={store}>
      <RequestBar />
      <App />
    </Provider>
  </StrictMode>,
)
