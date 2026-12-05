import { render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import * as api from './lib/api'
import App from './App'

vi.mock('./lib/supabase', () => ({ supabase: null, supabaseConfigured: true }))
vi.mock('./lib/api', () => ({
  ensureSession: vi.fn(),
  listMembers: vi.fn(),
  isJoined: vi.fn(),
  joinGroup: vi.fn(),
  createMember: vi.fn(),
  listTastings: vi.fn(),
  listWines: vi.fn(),
  listRatings: vi.fn(),
}))
const m = vi.mocked(api)

beforeEach(() => {
  vi.resetAllMocks()
  localStorage.clear()
})

it('un fallo de red al arrancar no borra la identidad guardada', async () => {
  localStorage.setItem('cata.memberId', 'm1')
  m.ensureSession.mockResolvedValue()
  m.listMembers.mockRejectedValue(new Error('No se pudo cargar el grupo'))
  render(<App />)
  expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeInTheDocument()
  expect(localStorage.getItem('cata.memberId')).toBe('m1')
})

it('si el miembro ya no existe, sí se borra la identidad', async () => {
  localStorage.setItem('cata.memberId', 'gone')
  m.ensureSession.mockResolvedValue()
  m.listMembers.mockResolvedValue([{ id: 'm1', name: 'Ana' }])
  m.isJoined.mockResolvedValue(true)
  render(<App />)
  expect(await screen.findByRole('button', { name: 'Ana' })).toBeInTheDocument()
  expect(localStorage.getItem('cata.memberId')).toBeNull()
})
