import { useSyncExternalStore } from 'react'

const read = () => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('token') ?? ''

const subscribe = (notify) => {
  window.addEventListener('hashchange', notify)
  return () => window.removeEventListener('hashchange', notify)
}

/** The `token` from an emailed link such as #/reset?token=... */
export default function useHashToken() {
  return useSyncExternalStore(subscribe, read)
}
