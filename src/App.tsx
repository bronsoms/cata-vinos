import { useEffect, useState } from 'react'
import { ensureSession, listMembers } from './lib/api'
import { clearIdentity, getMemberId, setMemberId } from './lib/identity'
import { supabaseConfigured } from './lib/supabase'
import type { Member } from './lib/types'
import { useRoute } from './router'
import GlobalRanking from './screens/GlobalRanking'
import Home from './screens/Home'
import Tasting from './screens/Tasting'
import Welcome from './screens/Welcome'

type State = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'welcome' } | { kind: 'ready'; me: Member }

export default function App() {
  const [state, setState] = useState<State>({ kind: 'loading' })
  const route = useRoute()

  async function boot() {
    setState({ kind: 'loading' })
    try {
      await ensureSession()
      const id = getMemberId()
      if (!id) return setState({ kind: 'welcome' })
      const members = await listMembers().catch(() => [] as Member[])
      const me = members.find((m) => m.id === id)
      if (!me) {
        clearIdentity()
        return setState({ kind: 'welcome' })
      }
      setState({ kind: 'ready', me })
    } catch (e) {
      setState({ kind: 'error', message: (e as Error).message })
    }
  }

  useEffect(() => {
    if (supabaseConfigured) boot()
  }, [])

  if (!supabaseConfigured) {
    return <main className="welcome"><h1>Cata de Vinos</h1><p className="error">Falta configurar Supabase (mira el README).</p></main>
  }
  if (state.kind === 'loading') return <main className="welcome"><div className="welcome-logo" aria-hidden>🍷</div><p className="muted">Cargando…</p></main>
  if (state.kind === 'error') {
    return (
      <main className="welcome">
        <p className="error">{state.message}</p>
        <button className="btn" onClick={boot}>Reintentar</button>
      </main>
    )
  }
  if (state.kind === 'welcome') {
    return <Welcome onDone={(id) => { setMemberId(id); boot() }} />
  }
  return <Screens me={state.me} route={route} onLogout={() => { clearIdentity(); setState({ kind: 'welcome' }) }} />
}

function Screens({ me, route, onLogout }: { me: Member; route: ReturnType<typeof useRoute>; onLogout: () => void }) {
  if (route.name === 'tasting') return <Tasting key={route.id} id={route.id} me={me} />
  if (route.name === 'global') return <GlobalRanking />
  return <Home me={me} onLogout={onLogout} />
}
