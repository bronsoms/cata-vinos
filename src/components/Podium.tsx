import type { RankedWine } from '../lib/ranking'
import { formatScore, tastingWinners } from '../lib/ranking'
import WineInfo from './WineInfo'

export default function Podium({ ranked }: { ranked: RankedWine[] }) {
  const winners = tastingWinners(ranked)
  if (winners.length === 0) return <div className="card podium empty" data-testid="podium"><p>Nadie ha votado</p></div>
  const top = ranked.filter((r) => r.rank === 1)
  const rest = ranked.filter((r) => r.rank !== null && r.rank > 1 && r.rank <= 3)
  return (
    <div className="card podium" data-testid="podium">
      <div className="trophy" aria-hidden>🏆</div>
      <p className="podium-label">{top.length > 1 ? 'Ganadores (empate)' : 'Ganador de la cata'}</p>
      {top.map((r) => (
        <div key={r.wine.id} className="podium-winner">
          <WineInfo wine={r.wine} />
          <div className="big-score">{formatScore(r.avg)}</div>
        </div>
      ))}
      {rest.length > 0 && (
        <ol className="podium-rest">
          {rest.map((r) => (
            <li key={r.wine.id}><span className="medal">{r.rank === 2 ? '🥈' : '🥉'}</span> {r.wine.name} <b>{formatScore(r.avg)}</b></li>
          ))}
        </ol>
      )}
    </div>
  )
}
