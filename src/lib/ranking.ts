import type { Rating, Tasting, Wine } from './types'

export interface RankedWine {
  wine: Wine
  avg: number | null
  votes: number
  rank: number | null
}

export interface GlobalEntry extends RankedWine {
  tasting: Tasting
  isWinner: boolean
}

export const MIN_GLOBAL_VOTES = 2

function compare(a: RankedWine, b: RankedWine): number {
  if (a.avg === null && b.avg === null) return a.wine.position - b.wine.position
  if (a.avg === null) return 1
  if (b.avg === null) return -1
  if (b.avg !== a.avg) return b.avg - a.avg
  return b.votes - a.votes
}

function assignRanks<T extends RankedWine>(sorted: T[]): T[] {
  let prev: T | null = null
  sorted.forEach((item, i) => {
    if (item.avg === null) {
      item.rank = null
    } else if (prev && prev.avg === item.avg && prev.votes === item.votes) {
      item.rank = prev.rank
    } else {
      item.rank = i + 1
    }
    prev = item
  })
  return sorted
}

function summarize(wine: Wine, ratings: Rating[]): RankedWine {
  const scores = ratings.filter((r) => r.wine_id === wine.id).map((r) => Number(r.score))
  const avg = scores.length ? scores.reduce((s, x) => s + x, 0) / scores.length : null
  return { wine, avg, votes: scores.length, rank: null }
}

export function rankTasting(wines: Wine[], ratings: Rating[]): RankedWine[] {
  return assignRanks(wines.map((w) => summarize(w, ratings)).sort(compare))
}

export function tastingWinners(ranked: RankedWine[]): Wine[] {
  return ranked.filter((x) => x.rank === 1).map((x) => x.wine)
}

export function rankGlobal(
  tastings: Tasting[],
  wines: Wine[],
  ratings: Rating[],
): { ranked: GlobalEntry[]; fewVotes: GlobalEntry[] } {
  const entries: GlobalEntry[] = []
  for (const t of tastings.filter((t) => t.status === 'closed')) {
    const ranked = rankTasting(wines.filter((w) => w.tasting_id === t.id), ratings)
    for (const x of ranked) {
      if (x.votes === 0) continue
      entries.push({ ...x, rank: null, tasting: t, isWinner: x.rank === 1 })
    }
  }
  entries.sort(compare)
  return {
    ranked: assignRanks(entries.filter((e) => e.votes >= MIN_GLOBAL_VOTES)),
    fewVotes: entries.filter((e) => e.votes < MIN_GLOBAL_VOTES),
  }
}

export function formatScore(n: number | null): string {
  if (n === null) return '–'
  return n.toFixed(1).replace('.', ',')
}
