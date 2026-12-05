export type WineType = 'tinto' | 'blanco' | 'rosado' | 'espumoso' | 'dulce' | 'otro'
export const WINE_TYPES: WineType[] = ['tinto', 'blanco', 'rosado', 'espumoso', 'dulce', 'otro']

export interface Member {
  id: string
  name: string
}

export interface Tasting {
  id: string
  title: string
  date: string
  status: 'open' | 'closed'
  created_by: string | null
  closed_at: string | null
}

export interface Wine {
  id: string
  tasting_id: string
  name: string
  winery: string | null
  vintage: number | null
  type: WineType | null
  price: number | null
  position: number
}

export interface Rating {
  id: string
  wine_id: string
  member_id: string
  score: number
  comment: string | null
  updated_at: string
}
