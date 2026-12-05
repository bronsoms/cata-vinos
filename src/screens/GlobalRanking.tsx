import WineInfo from '../components/WineInfo'
import { listRatings, listTastings, listWines } from '../lib/api'
import { formatScore, MIN_GLOBAL_VOTES, rankGlobal, type GlobalEntry } from '../lib/ranking'
import { useLiveTable } from '../lib/useLiveTable'
import { formatDate } from './Tasting'

async function loadGlobal() {
  const [tastings, wines, ratings] = await Promise.all([listTastings(), listWines(), listRatings()])
  return rankGlobal(tastings, wines, ratings)
}

function Row({ e, pos }: { e: GlobalEntry; pos: number | null }) {
  return (
    <li className={`card rank-row${pos === 1 ? ' first' : ''}`}>
      {pos !== null && <span className="rank-pos">{pos}</span>}
      <div className="rank-main">
        <WineInfo wine={e.wine} />
        <div className="muted small">
          {e.isWinner && <span title="Ganador de su cata">🏆 </span>}
          <a href={`#/cata/${e.tasting.id}`}>{e.tasting.title}</a> · {formatDate(e.tasting.date)} · {e.votes} {e.votes === 1 ? 'voto' : 'votos'}
        </div>
      </div>
      <span className="rank-score">{formatScore(e.avg)}</span>
    </li>
  )
}

export default function GlobalRanking() {
  const { data, error } = useLiveTable(loadGlobal, ['tastings', 'wines', 'ratings'])
  return (
    <main className="page">
      <a className="back" href="#/">‹ Catas</a>
      <h1>🏆 Ranking global</h1>
      <p className="muted small">Todos los vinos de las catas cerradas, por nota media.</p>
      {error && <p className="error">{error}</p>}
      {!data && !error && <p className="muted">Cargando…</p>}
      {data && data.ranked.length === 0 && data.fewVotes.length === 0 && <p className="muted center">Aún no hay catas cerradas</p>}
      {data && data.ranked.length > 0 && (
        <ol className="ranking" data-testid="global-ranked">
          {data.ranked.map((e) => <Row key={e.wine.id} e={e} pos={e.rank} />)}
        </ol>
      )}
      {data && data.fewVotes.length > 0 && (
        <>
          <h2>Pocos votos</h2>
          <p className="muted small">Vinos con menos de {MIN_GLOBAL_VOTES} votos: no entran en el ranking.</p>
          <ul className="ranking" data-testid="global-few">
            {data.fewVotes.map((e) => <Row key={e.wine.id} e={e} pos={null} />)}
          </ul>
        </>
      )}
    </main>
  )
}
