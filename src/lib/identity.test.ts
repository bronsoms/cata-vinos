import { beforeEach, expect, it } from 'vitest'
import { clearIdentity, getMemberId, setMemberId } from './identity'

beforeEach(() => localStorage.clear())

it('sin identidad devuelve null', () => {
  expect(getMemberId()).toBeNull()
})
it('guarda y recupera el id', () => {
  setMemberId('abc')
  expect(getMemberId()).toBe('abc')
  expect(localStorage.getItem('cata.memberId')).toBe('abc')
})
it('clearIdentity lo borra', () => {
  setMemberId('abc')
  clearIdentity()
  expect(getMemberId()).toBeNull()
})
