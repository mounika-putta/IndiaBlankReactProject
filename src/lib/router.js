import { useEffect, useState } from 'react'
const read = () => window.location.hash.replace(/^#/, '').split('?')[0] || '/'
export function useRoute() {
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const onChange = () => setRoute(read())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}
export const navigate = (path) => {
  window.location.hash = path
}
