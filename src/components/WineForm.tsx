import { useState, type FormEvent } from 'react'
import type { WineInput } from '../lib/api'
import { WINE_TYPES, type Wine, type WineType } from '../lib/types'

interface Props {
  tastingId: string
  initial?: Wine
  onSubmit: (input: WineInput) => Promise<void>
  onCancel: () => void
}

export default function WineForm({ tastingId, initial, onSubmit, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [winery, setWinery] = useState(initial?.winery ?? '')
  const [vintage, setVintage] = useState(initial?.vintage?.toString() ?? '')
  const [type, setType] = useState<WineType | ''>(initial?.type ?? '')
  const [price, setPrice] = useState(initial?.price?.toString() ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    const v = vintage.trim() ? parseInt(vintage, 10) : null
    const p = price.trim() ? parseFloat(price.replace(',', '.')) : null
    if (v !== null && (isNaN(v) || v < 1800 || v > 2200)) return setError('Añada no válida')
    if (p !== null && (isNaN(p) || p < 0)) return setError('Precio no válido')
    setBusy(true)
    setError(null)
    try {
      await onSubmit({ tasting_id: tastingId, name: name.trim(), winery: winery.trim() || null, vintage: v, type: type || null, price: p })
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <form className="card stack wine-form" onSubmit={submit}>
      <h3>{initial ? 'Editar vino' : 'Nuevo vino'}</h3>
      <label className="field"><span>Nombre *</span><input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus /></label>
      <label className="field"><span>Bodega</span><input value={winery} onChange={(e) => setWinery(e.target.value)} /></label>
      <div className="row">
        <label className="field"><span>Añada</span><input inputMode="numeric" value={vintage} onChange={(e) => setVintage(e.target.value)} placeholder="2020" /></label>
        <label className="field"><span>Precio €</span><input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
      </div>
      <label className="field"><span>Tipo</span>
        <select value={type} onChange={(e) => setType(e.target.value as WineType | '')}>
          <option value="">—</option>
          {WINE_TYPES.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
        </select>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button type="button" className="btn ghost" onClick={onCancel}>Cancelar</button>
        <button className="btn primary" disabled={busy || !name.trim()}>Guardar</button>
      </div>
    </form>
  )
}
