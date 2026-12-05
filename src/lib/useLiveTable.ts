import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'

export function useLiveTable<T>(load: () => Promise<T>, tables: string[]) {
  const [data, setData] = useState<T | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const loadRef = useRef(load)
  loadRef.current = load
  const seq = useRef(0)

  const reload = useCallback((): Promise<void> => {
    const id = ++seq.current
    return loadRef
      .current()
      .then((d) => {
        if (id === seq.current) {
          setData(d)
          setError(null)
        }
      })
      .catch((e: Error) => {
        if (id === seq.current) setError(e.message)
      })
  }, [])

  const key = tables.join(',')
  useEffect(() => {
    reload()
    if (!supabase) return
    const channel = supabase.channel(`live-${key}-${Math.random().toString(36).slice(2)}`)
    for (const table of key.split(',')) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => reload())
    }
    channel.subscribe()
    const onFocus = () => reload()
    window.addEventListener('focus', onFocus)
    return () => {
      window.removeEventListener('focus', onFocus)
      supabase?.removeChannel(channel)
    }
  }, [key, reload])

  return { data, error, reload }
}
