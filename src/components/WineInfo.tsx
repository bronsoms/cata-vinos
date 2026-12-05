import type { Wine } from '../lib/types'

export function wineDetails(w: Wine): string {
  return [w.winery, w.vintage, w.type && w.type[0].toUpperCase() + w.type.slice(1), w.price !== null && `${String(w.price).replace('.', ',')} €`]
    .filter(Boolean)
    .join(' · ')
}

export default function WineInfo({ wine }: { wine: Wine }) {
  const d = wineDetails(wine)
  return (
    <div className="wine-info">
      <div className="wine-name">{wine.name}</div>
      {d && <div className="wine-details">{d}</div>}
    </div>
  )
}
