import { useState, type FormEvent } from 'react'
import { createTasting, listRatings, listTastings, listWines } from '../lib/api'
import { formatScore, rankTasting, tastingWinners } from '../lib/ranking'
import type { Member } from '../lib/types'
import { useLiveTable } from '../lib/useLiveTable'
import { go } from '../router'
import { formatDate } from './Tasting'

async function loadHome() {
  const [tastings, wines, ratings] = await Promise.all([listTastings(), listWines(), listRatings()])
  return { tastings, wines, ratings }
}

function today(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function Home({ me, onLogout }: { me: Member; onLogout: () => void }) {
  const { data, error } = useLiveTable(loadHome, ['tastings', 'wines', 'ratings'])
  const [creating, setCreating] = useState(false)
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(today())
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const open = data?.tastings.find((t) => t.status === 'open')
  const closed = data?.tastings.filter((t) => t.status === 'closed') ?? []

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setFormError(null)
    try {
      const t = await createTasting(title.trim() || `Cata del ${formatDate(date)}`, date, me.id)
      go({ name: 'tasting', id: t.id })
    } catch (err) {
      setFormError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <main className="page">
      <header className="home-header">
        <div>
          <p className="muted small">Hola, {me.name}</p>
          <h1>🍷 Catas</h1>
        </div>
        <button className="link small" onClick={onLogout}>No soy {me.name}</button>
      </header>

      {error && <p className="error">{error}</p>}
      {!data && !error && <p className="muted">Cargando…</p>}

      {data && (
        <>
          {open ? (
            <a className="card open-tasting" href={`#/cata/${open.id}`}>
              <span className="badge open">Cata abierta</span>
              <h2>{open.title}</h2>
              <p className="muted">{formatDate(open.date)} · {data.wines.filter((w) => w.tasting_id === open.id).length} vinos</p>
              <span className="btn primary">Entrar a puntuar ›</span>
            </a>
          ) : creating ? (
            <form className="card stack" onSubmit={submit}>
              <h2>Nueva cata</h2>
              <label className="field"><span>Título</span><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={`Cata del ${formatDate(date)}`} maxLength={80} autoFocus /></label>
              <label className="field"><span>Fecha</span><input type="date" value={date} onChange={(e) => setDate(e.target.value || today())} /></label>
              {formError && <p className="error" role="alert">{formError}</p>}
              <div className="row">
                <button type="button" className="btn ghost" onClick={() => setCreating(false)}>Cancelar</button>
                <button className="btn primary" disabled={busy}>Crear</button>
              </div>
            </form>
          ) : (
            <button className="btn primary big" onClick={() => setCreating(true)}>+ Nueva cata</button>
          )}

          <a className="card global-link" href="#/ranking">🏆 Ranking global <span>›</span></a>

          <h2>Historial</h2>
          {closed.length === 0 && <p className="muted">Todavía no hay catas cerradas.</p>}
          <ul className="history">
            {closed.map((t) => {
              const winners = tastingWinners(rankTasting(data.wines.filter((w) => w.tasting_id === t.id), data.ratings))
              const ranked = rankTasting(winners, data.ratings)
              return (
                <li key={t.id}>
                  <a className="card history-item" href={`#/cata/${t.id}`}>
                    <div>
                      <div className="history-title">{t.title}</div>
                      <div className="muted small">{formatDate(t.date)}</div>
                    </div>
                    <div className="history-winner">
                      {winners.length ? <>🏆 {winners.map((w) => w.name).join(' / ')} <b>{formatScore(ranked[0].avg)}</b></> : <span className="muted">Sin votos</span>}
                    </div>
                  </a>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </main>
  )
}
