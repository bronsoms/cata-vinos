import { describe, expect, it } from 'vitest'
import { formatScore, rankGlobal, rankTasting, tastingWinners } from './ranking'
import type { Rating, Tasting, Wine } from './types'

let n = 0
const wine = (id: string, tasting_id = 't1'): Wine => ({
  id, tasting_id, name: `Vino ${id}`, winery: null, vintage: null, type: null, price: null, position: n++,
})
const r = (wine_id: string, member_id: string, score: number): Rating => ({
  id: `${wine_id}-${member_id}`, wine_id, member_id, score, comment: null, updated_at: '',
})
const tasting = (id: string, status: 'open' | 'closed'): Tasting => ({
  id, title: id, date: '2026-12-01', status, created_by: null, closed_at: null,
})

describe('rankTasting', () => {
  it('ordena por media descendente con puestos 1 y 2', () => {
    const res = rankTasting([wine('a'), wine('b')], [r('a', 'm1', 4), r('a', 'm2', 4), r('b', 'm1', 4.5), r('b', 'm2', 4.5)])
    expect(res.map((x) => [x.wine.id, x.avg, x.votes, x.rank])).toEqual([['b', 4.5, 2, 1], ['a', 4, 2, 2]])
  })

  it('a igual media gana el que tiene más votos', () => {
    const res = rankTasting([wine('a'), wine('b')], [r('a', 'm1', 4), r('a', 'm2', 4), r('b', 'm1', 4), r('b', 'm2', 4), r('b', 'm3', 4)])
    expect(res.map((x) => [x.wine.id, x.rank])).toEqual([['b', 1], ['a', 2]])
  })

  it('empate total comparte puesto y el siguiente salta', () => {
    const res = rankTasting([wine('a'), wine('b'), wine('c')], [r('a', 'm1', 4), r('b', 'm1', 4), r('c', 'm1', 2)])
    expect(res.map((x) => x.rank)).toEqual([1, 1, 3])
  })

  it('vino sin votos va al final con rank null', () => {
    const res = rankTasting([wine('z'), wine('a')], [r('a', 'm1', 1)])
    expect(res.map((x) => [x.wine.id, x.avg, x.votes, x.rank])).toEqual([['a', 1, 1, 1], ['z', null, 0, null]])
  })

  it('ignora notas de otros vinos', () => {
    const res = rankTasting([wine('a')], [r('a', 'm1', 3), r('x', 'm1', 5)])
    expect(res[0].votes).toBe(1)
  })
})

describe('tastingWinners', () => {
  it('sin vinos devuelve vacío', () => {
    expect(tastingWinners([])).toEqual([])
  })
  it('sin votos devuelve vacío', () => {
    expect(tastingWinners(rankTasting([wine('a')], []))).toEqual([])
  })
  it('empate total devuelve ambos', () => {
    const res = tastingWinners(rankTasting([wine('a'), wine('b')], [r('a', 'm1', 5), r('b', 'm1', 5)]))
    expect(res.map((w) => w.id).sort()).toEqual(['a', 'b'])
  })
})

describe('rankGlobal', () => {
  const tastings = [tasting('t1', 'closed'), tasting('t2', 'closed'), tasting('t3', 'open')]
  const wines = [wine('a', 't1'), wine('b', 't1'), wine('c', 't2'), wine('d', 't2'), wine('e', 't3')]
  const ratings = [
    r('a', 'm1', 5), r('a', 'm2', 4),
    r('b', 'm1', 3), r('b', 'm2', 3),
    r('c', 'm1', 4), r('c', 'm2', 4), r('c', 'm3', 4),
    r('d', 'm1', 5),
    r('e', 'm1', 5), r('e', 'm2', 5),
  ]
  const res = rankGlobal(tastings, wines, ratings)

  it('ignora catas abiertas', () => {
    expect([...res.ranked, ...res.fewVotes].some((x) => x.wine.id === 'e')).toBe(false)
  })
  it('vinos con un voto van a fewVotes', () => {
    expect(res.fewVotes.map((x) => x.wine.id)).toEqual(['d'])
  })
  it('ordena y marca ganadores de su cata', () => {
    expect(res.ranked.map((x) => [x.wine.id, x.rank, x.isWinner, x.tasting.id])).toEqual([
      ['a', 1, true, 't1'],
      ['c', 2, false, 't2'],
      ['b', 3, false, 't1'],
    ])
  })
  it('el ganador de una cata puede tener un solo voto', () => {
    const t = [tasting('t9', 'closed')]
    const out = rankGlobal(t, [wine('q', 't9')], [r('q', 'm1', 3)])
    expect(out.fewVotes[0].isWinner).toBe(true)
  })
})

describe('formatScore', () => {
  it('formatea con coma decimal', () => {
    expect(formatScore(3.5)).toBe('3,5')
    expect(formatScore(4)).toBe('4,0')
    expect(formatScore(3.666)).toBe('3,7')
    expect(formatScore(null)).toBe('–')
  })
})
