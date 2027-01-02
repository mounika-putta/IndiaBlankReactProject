import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
  // Alertify adds its messages straight to the page, outside React.
  document.querySelectorAll('.ajs-message').forEach((message) => message.remove())
})
