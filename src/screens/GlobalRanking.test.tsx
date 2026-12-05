import { render, screen, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import * as api from '../lib/api'
import type { Rating, Tasting, Wine } from '../lib/types'
import GlobalRanking from './GlobalRanking'

vi.mock('../lib/supabase', () => ({ supabase: null, supabaseConfigured: true }))
vi.mock('../lib/api', () => ({ listTastings: vi.fn(), listWines: vi.fn(), listRatings: vi.fn() }))
const m = vi.mocked(api)

const t = (id: string, title: string): Tasting => ({ id, title, date: '2026-11-01', status: 'closed', created_by: null, closed_at: null })
const w = (id: string, tasting_id: string, name: string): Wine => ({ id, tasting_id, name, winery: null, vintage: null, type: null, price: null, position: 0 })
const r = (wine_id: string, member_id: string, score: number): Rating => ({ id: wine_id + member_id, wine_id, member_id, score, comment: null, updated_at: '' })

beforeEach(() => vi.resetAllMocks())

it('muestra orden, ganadores y pocos votos', async () => {
  m.listTastings.mockResolvedValue([t('t1', 'Cata otoño'), t('t2', 'Cata invierno')])
  m.listWines.mockResolvedValue([w('a', 't1', 'Alfa'), w('b', 't1', 'Beta'), w('c', 't2', 'Gamma'), w('d', 't2', 'Delta')])
  m.listRatings.mockResolvedValue([
    r('a', '1', 5), r('a', '2', 4),
    r('b', '1', 3), r('b', '2', 3),
    r('c', '1', 4), r('c', '2', 4), r('c', '3', 4),
    r('d', '1', 5),
  ])
  render(<GlobalRanking />)
  const list = await screen.findByTestId('global-ranked')
  const rows = within(list).getAllByRole('listitem')
  expect(rows.map((x) => within(x).getByText(/Alfa|Beta|Gamma/).textContent)).toEqual(['Alfa', 'Gamma', 'Beta'])
  expect(rows[0]).toHaveTextContent('🏆')
  expect(rows[0]).toHaveTextContent('Cata otoño')
  expect(rows[1]).not.toHaveTextContent('🏆')
  const few = screen.getByTestId('global-few')
  expect(few).toHaveTextContent('Delta')
  expect(few).toHaveTextContent('🏆')
})

it('sin catas cerradas avisa', async () => {
  m.listTastings.mockResolvedValue([])
  m.listWines.mockResolvedValue([])
  m.listRatings.mockResolvedValue([])
  render(<GlobalRanking />)
  expect(await screen.findByText('Aún no hay catas cerradas')).toBeInTheDocument()
})
