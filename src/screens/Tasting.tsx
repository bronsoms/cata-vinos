import { useState } from 'react'
import Podium from '../components/Podium'
import Stars from '../components/Stars'
import WineForm from '../components/WineForm'
import WineInfo from '../components/WineInfo'
import {
  addWine, deleteTasting, deleteWine, listMembers, listRatings, listTastings, listWines, saveRating,
  setTastingStatus, updateWine,
} from '../lib/api'
import { formatScore, rankTasting } from '../lib/ranking'
import type { Member, Rating, Wine } from '../lib/types'
import { useLiveTable } from '../lib/useLiveTable'
import { go } from '../router'

async function loadTasting(id: string) {
  const [tastings, wines, members] = await Promise.all([listTastings(), listWines(id), listMembers()])
  const ratings = await listRatings(wines.map((w) => w.id))
  return {
    tasting: tastings.find((t) => t.id === id) ?? null,
    otherOpen: tastings.some((t) => t.status === 'open' && t.id !== id),
    wines,
    ratings,
    members,
  }
}

export default function Tasting({ id, me }: { id: string; me: Member }) {
  const { data, error: loadError, reload } = useLiveTable(() => loadTasting(id), ['tastings', 'wines', 'ratings', 'members'])
  const [tab, setTab] = useState<'wines' | 'ranking'>('wines')
  const [overrides, setOverrides] = useState<Record<string, number>>({})
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Wine | 'new' | null>(null)
  const [busy, setBusy] = useState(false)

  if (!data) {
    return <main className="page"><BackLink />{loadError ? <p className="error">{loadError}</p> : <p className="muted">Cargando…</p>}</main>
  }
  const { tasting, wines, ratings, members, otherOpen } = data
  if (!tasting) return <main className="page"><BackLink /><p>Esta cata ya no existe.</p></main>

  const open = tasting.status === 'open'
  const myRating = (wineId: string) => ratings.find((r) => r.wine_id === wineId && r.member_id === me.id)
  const myScore = (wineId: string) => overrides[wineId] ?? myRating(wineId)?.score ?? null
  const ranked = rankTasting(wines, ratings)
  const nameOf = (memberId: string) => members.find((m) => m.id === memberId)?.name ?? '¿?'

  async function rate(wineId: string, score: number) {
    setError(null)
    setOverrides((o) => ({ ...o, [wineId]: score }))
    try {
      await saveRating(wineId, me.id, score)
      await reload()
      // Ya tenemos el valor real: quitar el provisional si nadie lo ha cambiado entretanto
      setOverrides((o) => {
        if (o[wineId] !== score) return o
        const { [wineId]: _drop, ...rest } = o
        return rest
      })
    } catch (e) {
      setOverrides((o) => {
        const { [wineId]: _drop, ...rest } = o
        return rest
      })
      setError((e as Error).message)
    }
  }

  async function saveComment(wineId: string, comment: string) {
    const current = myRating(wineId)
    const score = myScore(wineId)
    if (score === null || (current?.comment ?? '') === comment.trim()) return
    try {
      await saveRating(wineId, me.id, score, comment)
      reload()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  async function act(fn: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await fn()
      reload()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const closeTasting = () => {
    if (confirm('¿Cerrar la cata? Ya no se podrán cambiar las notas.')) act(() => setTastingStatus(tasting.id, 'closed'))
  }
  const reopen = () => act(() => setTastingStatus(tasting.id, 'open'))
  const remove = () => {
    if (confirm(`¿Borrar la cata "${tasting.title}" con todos sus vinos y notas? No se puede deshacer.`)) {
      act(async () => {
        await deleteTasting(tasting.id)
        go({ name: 'home' })
      })
    }
  }
  const removeWine = (w: Wine) => {
    if (confirm(`¿Quitar "${w.name}"? Se borrarán sus notas.`)) act(() => deleteWine(w.id))
  }

  return (
    <main className="page">
      <BackLink />
      <header className="tasting-header">
        <h1>{tasting.title}</h1>
        <p className="muted">{formatDate(tasting.date)} · {open ? <span className="badge open">Abierta</span> : <span className="badge">Cerrada</span>}</p>
      </header>

      {error && <p className="error" role="alert">{error}</p>}

      {!open && (
        <>
          <Podium ranked={ranked} />
          <h2>Clasificación</h2>
          <RankingList ranked={ranked} ratings={ratings} myScore={myScore} nameOf={nameOf} showComments />
          <div className="actions">
            {otherOpen
              ? <p className="muted small">Para reabrirla, primero cierra la cata que está abierta.</p>
              : <button className="btn" disabled={busy} onClick={reopen}>Reabrir cata</button>}
            <button className="btn danger ghost" disabled={busy} onClick={remove}>Borrar cata</button>
          </div>
        </>
      )}

      {open && (
        <>
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'wines'} className={tab === 'wines' ? 'active' : ''} onClick={() => setTab('wines')}>Vinos ({wines.length})</button>
            <button role="tab" aria-selected={tab === 'ranking'} className={tab === 'ranking' ? 'active' : ''} onClick={() => setTab('ranking')}>Ranking</button>
          </div>

          {tab === 'wines' && (
            <section className="stack">
              {wines.length === 0 && !editing && <p className="muted center">Aún no hay vinos. ¡Añade el primero!</p>}
              {wines.map((w) =>
                editing !== 'new' && editing?.id === w.id ? (
                  <WineForm key={w.id} tastingId={tasting.id} initial={w} onCancel={() => setEditing(null)}
                    onSubmit={async (input) => { await updateWine(w.id, input); setEditing(null); reload() }} />
                ) : (
                  <WineCard key={w.id} wine={w} ranked={ranked.find((r) => r.wine.id === w.id)!} mine={myScore(w.id)}
                    myComment={myRating(w.id)?.comment ?? ''} onRate={(s) => rate(w.id, s)} onComment={(c) => saveComment(w.id, c)}
                    onEdit={() => setEditing(w)} onRemove={() => removeWine(w)} />
                ),
              )}
              {editing === 'new' ? (
                <WineForm tastingId={tasting.id} onCancel={() => setEditing(null)}
                  onSubmit={async (input) => { await addWine(input); setEditing(null); reload() }} />
              ) : (
                <button className="btn add" onClick={() => setEditing('new')}>Añadir vino</button>
              )}
            </section>
          )}

          {tab === 'ranking' && (
            <section>
              <p className="muted small">Se actualiza en directo mientras el grupo puntúa.</p>
              <RankingList ranked={ranked} ratings={ratings} myScore={myScore} nameOf={nameOf} />
            </section>
          )}

          <div className="actions">
            <button className="btn primary" disabled={busy || wines.length === 0} onClick={closeTasting}>Cerrar cata y ver ganador</button>
            <button className="btn danger ghost" disabled={busy} onClick={remove}>Borrar cata</button>
          </div>
        </>
      )}
    </main>
  )
}

function BackLink() {
  return <a className="back" href="#/">‹ Catas</a>
}

export function formatDate(d: string): string {
  const date = new Date(`${d}T12:00:00`)
  return date.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
}

interface CardProps {
  wine: Wine
  ranked: { avg: number | null; votes: number }
  mine: number | null
  myComment: string
  onRate: (s: number) => void
  onComment: (c: string) => void
  onEdit: () => void
  onRemove: () => void
}

function WineCard({ wine, ranked, mine, myComment, onRate, onComment, onEdit, onRemove }: CardProps) {
  const [comment, setComment] = useState(myComment)
  return (
    <article className="card wine-card">
      <div className="wine-card-top">
        <WineInfo wine={wine} />
        <details className="menu">
          <summary aria-label="Opciones del vino">⋯</summary>
          <div className="menu-items">
            <button onClick={onEdit}>Editar</button>
            <button className="danger" onClick={onRemove}>Quitar</button>
          </div>
        </details>
      </div>
      <div role="group" aria-label={`Tu nota para ${wine.name}`} className="my-rating">
        <Stars value={mine} onChange={onRate} size="lg" mine />
      </div>
      <textarea className="comment" rows={1} placeholder={mine === null ? 'Pon nota para poder comentar' : 'Comentario (opcional)'}
        disabled={mine === null} value={comment} maxLength={500}
        onChange={(e) => setComment(e.target.value)} onBlur={() => onComment(comment)} />
      <div className="group-score muted small">
        Grupo: <b>{formatScore(ranked.avg)}</b> · {ranked.votes} {ranked.votes === 1 ? 'voto' : 'votos'}
      </div>
    </article>
  )
}

interface ListProps {
  ranked: ReturnType<typeof rankTasting>
  ratings: Rating[]
  myScore: (wineId: string) => number | null
  nameOf: (memberId: string) => string
  showComments?: boolean
}

function RankingList({ ranked, ratings, myScore, nameOf, showComments }: ListProps) {
  if (ranked.length === 0) return <p className="muted center">Sin vinos.</p>
  return (
    <ol className="ranking">
      {ranked.map((r) => {
        const rs = ratings.filter((x) => x.wine_id === r.wine.id)
        return (
          <li key={r.wine.id} className={`card rank-row${r.rank === 1 ? ' first' : ''}`}>
            <span className="rank-pos">{r.rank ?? '–'}</span>
            <div className="rank-main">
              <WineInfo wine={r.wine} />
              <div className="muted small">{r.votes} {r.votes === 1 ? 'voto' : 'votos'} · tu nota: {formatScore(myScore(r.wine.id))}</div>
              {showComments && rs.length > 0 && (
                <ul className="votes">
                  {rs.map((x) => (
                    <li key={x.id}><b>{nameOf(x.member_id)}</b> {formatScore(x.score)}{x.comment && <> — <i>{x.comment}</i></>}</li>
                  ))}
                </ul>
              )}
            </div>
            <span className="rank-score">{formatScore(r.avg)}</span>
          </li>
        )
      })}
    </ol>
  )
}
