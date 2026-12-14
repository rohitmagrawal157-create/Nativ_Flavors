import { clearGuestSession } from '../api/cart.api'

export function logout(): void {
  window.localStorage.removeItem('access_token')
  window.localStorage.removeItem('auth_user')
  clearGuestSession()
  window.dispatchEvent(new Event('cart:changed'))
  window.dispatchEvent(new Event('auth:changed'))
  window.dispatchEvent(new Event('auth:logout'))
}

export function getAuthToken(): string | null {
  return window.localStorage.getItem('access_token') ?? null
}

export function getAuthUser<T = { email: string; id?: number | string }>(): T | null {
  try {
    const raw = window.localStorage.getItem('auth_user')
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}
