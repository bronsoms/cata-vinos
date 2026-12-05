import { useEffect, useState, type FormEvent } from 'react'
import { createMember, isJoined, joinGroup, listMembers } from '../lib/api'
import type { Member } from '../lib/types'

type Step = 'loading' | 'key' | 'name'

export default function Welcome({ onDone }: { onDone: (memberId: string) => void }) {
  const [step, setStep] = useState<Step>('loading')
  const [key, setKey] = useState('')
  const [members, setMembers] = useState<Member[]>([])
  const [newName, setNewName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function goToNames() {
    setMembers(await listMembers())
    setStep('name')
  }

  useEffect(() => {
    isJoined()
      .then((ok) => (ok ? goToNames() : setStep('key')))
      .catch((e: Error) => {
        setError(e.message)
        setStep('key')
      })
  }, [])

  async function submitKey(e: FormEvent) {
    e.preventDefault()
    if (!key.trim()) return
    setBusy(true)
    setError(null)
    try {
      if (await joinGroup(key)) await goToNames()
      else setError('Clave incorrecta')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function submitName(e: FormEvent) {
    e.preventDefault()
    const name = newName.trim()
    if (!name) return
    const existing = members.find((m) => m.name.trim().toLowerCase() === name.toLowerCase())
    if (existing) return onDone(existing.id)
    setBusy(true)
    setError(null)
    try {
      const m = await createMember(name)
      onDone(m.id)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="welcome">
      <div className="welcome-logo" aria-hidden>🍷</div>
      <h1>Cata de Vinos</h1>
      {step === 'loading' && <p className="muted">Conectando…</p>}

      {step === 'key' && (
        <form onSubmit={submitKey} className="card stack">
          <p>Introduce la clave que te ha pasado tu grupo.</p>
          <label className="field">
            <span>Clave del grupo</span>
            <input value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" autoCapitalize="off" />
          </label>
          <button className="btn primary" disabled={busy || !key.trim()}>Entrar</button>
        </form>
      )}

      {step === 'name' && (
        <div className="card stack">
          <p>¿Quién eres?</p>
          {members.length > 0 && (
            <div className="chips">
              {members.map((m) => (
                <button key={m.id} className="chip" onClick={() => onDone(m.id)}>{m.name}</button>
              ))}
            </div>
          )}
          <form onSubmit={submitName} className="stack">
            <label className="field">
              <span>Tu nombre</span>
              <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={40} placeholder={members.length ? 'Si no estás en la lista' : ''} />
            </label>
            <button className="btn" disabled={busy || !newName.trim()}>Añadirme</button>
          </form>
        </div>
      )}

      {error && <p className="error" role="alert">{error}</p>}
    </main>
  )
}
