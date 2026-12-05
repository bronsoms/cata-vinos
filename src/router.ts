import { useEffect, useState } from 'react'

export type Route = { name: 'home' } | { name: 'tasting'; id: string } | { name: 'global' }

export function parseHash(hash: string): Route {
  const h = hash.replace(/^#/, '')
  const cata = h.match(/^\/cata\/([\w-]+)$/)
  if (cata) return { name: 'tasting', id: cata[1] }
  if (h === '/ranking') return { name: 'global' }
  return { name: 'home' }
}

export function hrefFor(r: Route): string {
  if (r.name === 'tasting') return `#/cata/${r.id}`
  if (r.name === 'global') return '#/ranking'
  return '#/'
}

export function go(r: Route): void {
  window.location.hash = hrefFor(r)
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash))
  useEffect(() => {
    const on = () => {
      setRoute(parseHash(window.location.hash))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}
