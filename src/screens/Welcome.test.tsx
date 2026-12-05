import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import * as api from '../lib/api'
import Welcome from './Welcome'

vi.mock('../lib/api', () => ({
  isJoined: vi.fn(),
  joinGroup: vi.fn(),
  listMembers: vi.fn(),
  createMember: vi.fn(),
}))
const m = vi.mocked(api)

beforeEach(() => {
  vi.resetAllMocks()
  m.listMembers.mockResolvedValue([{ id: 'm1', name: 'Ana' }, { id: 'm2', name: 'Luis' }])
})

it('clave incorrecta muestra error y no avanza', async () => {
  m.isJoined.mockResolvedValue(false)
  m.joinGroup.mockResolvedValue(false)
  render(<Welcome onDone={vi.fn()} />)
  await userEvent.type(await screen.findByLabelText('Clave del grupo'), 'mala')
  await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
  expect(await screen.findByText('Clave incorrecta')).toBeInTheDocument()
  expect(m.listMembers).not.toHaveBeenCalled()
})

it('clave buena muestra la lista de nombres', async () => {
  m.isJoined.mockResolvedValue(false)
  m.joinGroup.mockResolvedValue(true)
  render(<Welcome onDone={vi.fn()} />)
  await userEvent.type(await screen.findByLabelText('Clave del grupo'), 'buena')
  await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
  expect(await screen.findByRole('button', { name: 'Ana' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Luis' })).toBeInTheDocument()
})

it('si ya está unido salta directamente a elegir nombre y llama onDone', async () => {
  m.isJoined.mockResolvedValue(true)
  const onDone = vi.fn()
  render(<Welcome onDone={onDone} />)
  await userEvent.click(await screen.findByRole('button', { name: 'Luis' }))
  expect(onDone).toHaveBeenCalledWith('m2')
})

it('crear un nombre que ya existe (otras mayúsculas) usa el existente', async () => {
  m.isJoined.mockResolvedValue(true)
  const onDone = vi.fn()
  render(<Welcome onDone={onDone} />)
  await userEvent.type(await screen.findByLabelText('Tu nombre'), ' ana ')
  await userEvent.click(screen.getByRole('button', { name: 'Añadirme' }))
  expect(m.createMember).not.toHaveBeenCalled()
  expect(onDone).toHaveBeenCalledWith('m1')
})

it('crear un nombre nuevo llama createMember', async () => {
  m.isJoined.mockResolvedValue(true)
  m.createMember.mockResolvedValue({ id: 'm3', name: 'Marta' })
  const onDone = vi.fn()
  render(<Welcome onDone={onDone} />)
  await userEvent.type(await screen.findByLabelText('Tu nombre'), 'Marta')
  await userEvent.click(screen.getByRole('button', { name: 'Añadirme' }))
  expect(m.createMember).toHaveBeenCalledWith('Marta')
  expect(onDone).toHaveBeenCalledWith('m3')
})
