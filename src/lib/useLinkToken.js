import { useSyncExternalStore } from 'react'

const read = () => new URLSearchParams(window.location.search).get('token') ?? ''

const subscribe = (notify) => {
  window.addEventListener('popstate', notify)
  return () => window.removeEventListener('popstate', notify)
}

/** The `token` from an emailed link such as /reset?token=... */
export default function useLinkToken() {
  return useSyncExternalStore(subscribe, read)
}
