import { db } from './supabase'
import type { Member, Rating, Tasting, Wine } from './types'

export type WineInput = Omit<Wine, 'id' | 'position'>

function fail(error: { message: string; code?: string } | null, fallback: string): never {
  if (error?.message?.includes('La cata está cerrada')) throw new Error('La cata está cerrada')
  if (error?.code === '23505') throw new Error(fallback.includes('nombre') ? 'Ese nombre ya existe' : 'Ya hay una cata abierta')
  throw new Error(fallback)
}

export async function ensureSession(): Promise<void> {
  const { data } = await db().auth.getSession()
  if (data.session) return
  const { error } = await db().auth.signInAnonymously()
  if (error) throw new Error('No se pudo conectar. Revisa tu conexión.')
}

export async function joinGroup(key: string): Promise<boolean> {
  const { data, error } = await db().rpc('join_group', { p_key: key.trim() })
  if (error) fail(error, 'No se pudo comprobar la clave')
  return data === true
}

export async function isJoined(): Promise<boolean> {
  const { data, error } = await db().rpc('is_allowed')
  if (error) fail(error, 'No se pudo conectar')
  return data === true
}

export async function listMembers(): Promise<Member[]> {
  const { data, error } = await db().from('members').select('id,name').order('name')
  if (error) fail(error, 'No se pudo cargar el grupo')
  return data as Member[]
}

export async function createMember(name: string): Promise<Member> {
  const { data, error } = await db().from('members').insert({ name: name.trim() }).select('id,name').single()
  if (error) fail(error, 'No se pudo crear el nombre')
  return data as Member
}

const TASTING_COLS = 'id,title,date,status,created_by,closed_at'

export async function listTastings(): Promise<Tasting[]> {
  const { data, error } = await db().from('tastings').select(TASTING_COLS).order('date', { ascending: false }).order('created_at', { ascending: false })
  if (error) fail(error, 'No se pudieron cargar las catas')
  return data as Tasting[]
}

export async function createTasting(title: string, date: string, createdBy: string): Promise<Tasting> {
  const { data, error } = await db().from('tastings').insert({ title: title.trim(), date, created_by: createdBy, status: 'open' }).select(TASTING_COLS).single()
  if (error) fail(error, 'No se pudo crear la cata')
  return data as Tasting
}

export async function setTastingStatus(id: string, status: 'open' | 'closed'): Promise<void> {
  const { error } = await db().from('tastings').update({ status, closed_at: status === 'closed' ? new Date().toISOString() : null }).eq('id', id)
  if (error) fail(error, status === 'open' ? 'No se pudo reabrir la cata' : 'No se pudo cerrar la cata')
}

export async function deleteTasting(id: string): Promise<void> {
  const { error } = await db().from('tastings').delete().eq('id', id)
  if (error) fail(error, 'No se pudo borrar la cata')
}

const WINE_COLS = 'id,tasting_id,name,winery,vintage,type,price,position'

export async function listWines(tastingId?: string): Promise<Wine[]> {
  let q = db().from('wines').select(WINE_COLS).order('position').order('created_at')
  if (tastingId) q = q.eq('tasting_id', tastingId)
  const { data, error } = await q
  if (error) fail(error, 'No se pudieron cargar los vinos')
  return (data as Wine[]).map((w) => ({ ...w, price: w.price === null ? null : Number(w.price) }))
}

export async function addWine(input: WineInput): Promise<Wine> {
  const { data, error } = await db().from('wines').insert({ ...input, position: Date.now() % 2147483647 }).select(WINE_COLS).single()
  if (error) fail(error, 'No se pudo añadir el vino')
  return data as Wine
}

export async function updateWine(id: string, patch: Partial<WineInput>): Promise<void> {
  const { error } = await db().from('wines').update(patch).eq('id', id)
  if (error) fail(error, 'No se pudo guardar el vino')
}

export async function deleteWine(id: string): Promise<void> {
  const { error } = await db().from('wines').delete().eq('id', id)
  if (error) fail(error, 'No se pudo quitar el vino')
}

export async function listRatings(wineIds?: string[]): Promise<Rating[]> {
  if (wineIds && wineIds.length === 0) return []
  let q = db().from('ratings').select('id,wine_id,member_id,score,comment,updated_at')
  if (wineIds) q = q.in('wine_id', wineIds)
  const { data, error } = await q
  if (error) fail(error, 'No se pudieron cargar las notas')
  return (data as Rating[]).map((r) => ({ ...r, score: Number(r.score) }))
}

export async function saveRating(wineId: string, memberId: string, score: number, comment?: string | null): Promise<void> {
  const row: Record<string, unknown> = { wine_id: wineId, member_id: memberId, score }
  if (comment !== undefined) row.comment = comment?.trim() || null
  const { error } = await db().from('ratings').upsert(row, { onConflict: 'wine_id,member_id' })
  if (error) fail(error, 'No se pudo guardar, inténtalo de nuevo')
}
