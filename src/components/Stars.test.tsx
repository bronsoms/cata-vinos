import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import Stars from './Stars'

function clickStar(index: number, side: 'left' | 'right') {
  const star = screen.getAllByTestId('star')[index]
  star.getBoundingClientRect = () => ({ left: 100, width: 40, top: 0, height: 40, right: 140, bottom: 40, x: 100, y: 0, toJSON() {} })
  fireEvent.click(star, { clientX: side === 'left' ? 110 : 130 })
}

it('mitad izquierda de la 4ª estrella = 3,5', () => {
  const onChange = vi.fn()
  render(<Stars value={null} onChange={onChange} />)
  clickStar(3, 'left')
  expect(onChange).toHaveBeenCalledWith(3.5)
})

it('mitad derecha de la 4ª estrella = 4', () => {
  const onChange = vi.fn()
  render(<Stars value={null} onChange={onChange} />)
  clickStar(3, 'right')
  expect(onChange).toHaveBeenCalledWith(4)
})

it('botón 0 da nota 0', () => {
  const onChange = vi.fn()
  render(<Stars value={2} onChange={onChange} />)
  fireEvent.click(screen.getByRole('button', { name: 'Poner un 0' }))
  expect(onChange).toHaveBeenCalledWith(0)
})

it('solo lectura no llama ni muestra botón 0', () => {
  render(<Stars value={2.5} />)
  expect(screen.queryByRole('button', { name: 'Poner un 0' })).toBeNull()
  expect(screen.getByLabelText('Nota 2,5 de 5')).toBeInTheDocument()
})
