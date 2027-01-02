import { useEffect, useSyncExternalStore } from 'react'

/** Links sent or bookmarked before the "#" was dropped (/#/reset?token=…) keep working. */
const upgradeHashUrl = () => {
  if (window.location.hash.startsWith('#/'))
    window.history.replaceState(null, '', window.location.hash.slice(1))
}
upgradeHashUrl()

const changed = () => window.dispatchEvent(new PopStateEvent('popstate'))

/** `replace` is for redirects, so the Back button does not return to a page that only bounces again. */
export const navigate = (path, { replace = false } = {}) => {
  const same = path === window.location.pathname + window.location.search
  window.history[replace || same ? 'replaceState' : 'pushState'](null, '', path)
  changed()
}

const subscribe = (notify) => {
  window.addEventListener('popstate', notify)
  return () => window.removeEventListener('popstate', notify)
}
const read = () => window.location.pathname.replace(/(.)\/$/, '$1')

/** Keeps ordinary <a href="/…"> links inside the app instead of reloading the page. */
const onLinkClick = (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
    return
  const link = e.target.closest?.('a[href^="/"]')
  if (!link || link.target || link.hasAttribute('download')) return
  e.preventDefault()
  navigate(link.getAttribute('href'))
}

export function useRoute() {
  useEffect(() => {
    const onHashChange = () => {
      upgradeHashUrl()
      changed()
    }
    document.addEventListener('click', onLinkClick)
    window.addEventListener('hashchange', onHashChange)
    return () => {
      document.removeEventListener('click', onLinkClick)
      window.removeEventListener('hashchange', onHashChange)
    }
  }, [])
  return useSyncExternalStore(subscribe, read)
}
