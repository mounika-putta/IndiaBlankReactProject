import { useSyncExternalStore } from 'react'

import { pendingRequests } from '@/services/api'

/** A thin bar across the top while anything is being loaded or saved. */
export default function RequestBar() {
  const busy = useSyncExternalStore(pendingRequests.subscribe, pendingRequests.any)
  return busy ? <div className="request-bar" role="progressbar" aria-label="Working…" /> : null
}
