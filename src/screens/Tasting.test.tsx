import { render, screen, waitFor } from '@testing-library/react'
import { fireEvent } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import * as api from '../lib/api'
import type { Rating, Tasting as T, Wine } from '../lib/types'
import Tasting from './Tasting'

vi.mock('../lib/supabase', () => ({ supabase: null, supabaseConfigured: true }))
vi.mock('../lib/api', () => ({
  listTastings: vi.fn(),
  listWines: vi.fn(),
  listRatings: vi.fn(),
  listMembers: vi.fn(),
  saveRating: vi.fn(),
  setTastingStatus: vi.fn(),
  deleteTasting: vi.fn(),
  addWine: vi.fn(),
  updateWine: vi.fn(),
  deleteWine: vi.fn(),
}))
const m = vi.mocked(api)
const me = { id: 'm1', name: 'Ana' }
const tasting = (status: 'open' | 'closed'): T => ({ id: 't1', title: 'Cata de diciembre', date: '2026-12-05', status, created_by: null, closed_at: null })
const wine: Wine = { id: 'w1', tasting_id: 't1', name: 'Protos', winery: 'Bodegas Protos', vintage: 2019, type: 'tinto', price: 12, position: 1 }
const myRating: Rating = { id: 'r1', wine_id: 'w1', member_id: 'm1', score: 2, comment: null, updated_at: '' }

beforeEach(() => {
  vi.resetAllMocks()
  m.listMembers.mockResolvedValue([me])
  m.listWines.mockResolvedValue([wine])
})

it('si falla guardar la nota, la estrella vuelve a la nota anterior y avisa', async () => {
  m.listTastings.mockResolvedValue([tasting('open')])
  m.listRatings.mockResolvedValue([myRating])
  m.saveRating.mockRejectedValue(new Error('No se pudo guardar, inténtalo de nuevo'))
  render(<Tasting id="t1" me={me} />)
  const mine = await screen.findByLabelText('Tu nota para Protos')
  expect(mine).toHaveAccessibleName('Tu nota para Protos')
  expect(screen.getByLabelText('Nota 2,0 de 5', { selector: '[data-mine]' })).toBeInTheDocument()
  const star = mine.querySelectorAll('[data-testid="star"]')[4] as HTMLElement
  star.getBoundingClientRect = () => ({ left: 0, width: 40, top: 0, height: 40, right: 40, bottom: 40, x: 0, y: 0, toJSON() {} })
  fireEvent.click(star, { clientX: 30 })
  expect(m.saveRating).toHaveBeenCalledWith('w1', 'm1', 5)
  expect(await screen.findByText('No se pudo guardar, inténtalo de nuevo')).toBeInTheDocument()
  await waitFor(() => expect(screen.getByLabelText('Nota 2,0 de 5', { selector: '[data-mine]' })).toBeInTheDocument())
})

it('cata cerrada sin votos dice "Nadie ha votado" y oculta "Añadir vino"', async () => {
  m.listTastings.mockResolvedValue([tasting('closed')])
  m.listRatings.mockResolvedValue([])
  render(<Tasting id="t1" me={me} />)
  expect(await screen.findByText('Nadie ha votado')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Añadir vino' })).toBeNull()
})

it('cata cerrada con votos muestra el ganador en el podio', async () => {
  m.listTastings.mockResolvedValue([tasting('closed')])
  m.listRatings.mockResolvedValue([myRating])
  render(<Tasting id="t1" me={me} />)
  const podium = await screen.findByTestId('podium')
  expect(podium).toHaveTextContent('Protos')
})

it('cata abierta muestra "Añadir vino"', async () => {
  m.listTastings.mockResolvedValue([tasting('open')])
  m.listRatings.mockResolvedValue([])
  render(<Tasting id="t1" me={me} />)
  expect(await screen.findByRole('button', { name: 'Añadir vino' })).toBeInTheDocument()
})

it('tras guardar, la estrella refleja el valor real de la base de datos', async () => {
  m.listTastings.mockResolvedValue([tasting('open')])
  m.listRatings.mockResolvedValueOnce([myRating]).mockResolvedValue([{ ...myRating, score: 3 }])
  m.saveRating.mockResolvedValue()
  render(<Tasting id="t1" me={me} />)
  const mine = await screen.findByLabelText('Tu nota para Protos')
  const star = mine.querySelectorAll('[data-testid="star"]')[4] as HTMLElement
  star.getBoundingClientRect = () => ({ left: 0, width: 40, top: 0, height: 40, right: 40, bottom: 40, x: 0, y: 0, toJSON() {} })
  fireEvent.click(star, { clientX: 30 })
  await waitFor(() => expect(screen.getByLabelText('Nota 3,0 de 5', { selector: '[data-mine]' })).toBeInTheDocument())
})
