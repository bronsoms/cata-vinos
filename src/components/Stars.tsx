import type { MouseEvent } from 'react'
import { formatScore } from '../lib/ranking'

interface Props {
  value: number | null
  onChange?: (v: number) => void
  size?: 'sm' | 'lg'
  mine?: boolean
}

export default function Stars({ value, onChange, size = 'sm', mine }: Props) {
  const editable = Boolean(onChange)

  function click(i: number, e: MouseEvent<HTMLElement>) {
    if (!onChange) return
    const rect = e.currentTarget.getBoundingClientRect()
    const left = e.clientX - rect.left < rect.width / 2
    onChange(left ? i + 0.5 : i + 1)
  }

  const label = value === null ? 'Sin nota' : `Nota ${formatScore(value)} de 5`

  return (
    <div className={`stars stars-${size}${editable ? ' editable' : ''}`} role="img" aria-label={label} data-mine={mine ? '' : undefined}>
      {editable && (
        <button type="button" className="stars-zero" aria-label="Poner un 0" onClick={() => onChange!(0)}>0</button>
      )}
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = value === null ? 0 : Math.max(0, Math.min(1, value - i))
        return (
          <span key={i} data-testid="star" className="star" onClick={(e) => click(i, e)}>
            <span className="star-bg">★</span>
            <span className="star-fg" style={{ width: `${fill * 100}%` }}>★</span>
          </span>
        )
      })}
      {editable && <span className="stars-value">{value === null ? '–' : formatScore(value)}</span>}
    </div>
  )
}
