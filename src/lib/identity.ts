const KEY = 'cata.memberId'

export function getMemberId(): string | null {
  return localStorage.getItem(KEY)
}

export function setMemberId(id: string): void {
  localStorage.setItem(KEY, id)
}

export function clearIdentity(): void {
  localStorage.removeItem(KEY)
}
