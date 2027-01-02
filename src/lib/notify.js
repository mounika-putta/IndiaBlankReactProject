import alertify from 'alertifyjs'
import 'alertifyjs/build/css/alertify.css'

alertify.set('notifier', 'position', 'top-right')

/** Success and error messages. Errors stay longer; a click closes either. */
export default function notify(message, tone = 'success') {
  // Alertify reads strings as HTML, and messages carry names people typed: pass plain text.
  const text = document.createElement('span')
  text.textContent = message
  alertify.notify(text, tone, tone === 'error' ? 7 : 4)
}
