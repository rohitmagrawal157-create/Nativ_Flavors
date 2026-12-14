import { API_BASE_URL } from '@/lib/env'
import { apiClient } from './client'

const REGISTER_URL = `${API_BASE_URL}/api/register`
const LOGIN_URL = `${API_BASE_URL}/api/login`

export interface AuthUser {
  id: number | string
  name: string
  email: string
  phone?: string
}

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest {
  name: string
  email: string
  password: string
  phone?: string
  mobile?: string
}

function pickToken(data: Record<string, unknown>) {
  const nested = data.data && typeof data.data === 'object' ? (data.data as Record<string, unknown>) : null
  return (
    (data.token as string | undefined) ||
    (data.access_token as string | undefined) ||
    (nested?.token as string | undefined) ||
    (nested?.access_token as string | undefined) ||
    (data.auth_token as string | undefined) ||
    null
  )
}

export async function login(req: LoginRequest, sessionId?: string): Promise<{ token: string; user: AuthUser }> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  }
  if (sessionId) {
    headers['Session-Id'] = sessionId
    headers['session-id'] = sessionId
    headers['x-session-id'] = sessionId
  }

  const res = await apiClient.post(LOGIN_URL, req, { headers })
  const data = (res.data ?? {}) as Record<string, unknown>

  if (data.status === false) {
    throw new Error(String(data.message || 'Login failed. Please check your credentials.'))
  }

  const token = pickToken(data)
  if (!token) {
    throw new Error('No access token received from the server.')
  }

  const backendUser =
    (data.user as AuthUser | undefined) ||
    ((data.data as { user?: AuthUser } | undefined)?.user)

  const user: AuthUser = {
    id: backendUser?.id ?? (data.user_id as number | undefined) ?? req.email.split('@')[0],
    name: backendUser?.name ?? req.email.split('@')[0],
    email: backendUser?.email ?? req.email,
    phone: backendUser?.phone,
  }

  window.localStorage.setItem('access_token', token)
  window.localStorage.setItem('auth_user', JSON.stringify(user))
  window.dispatchEvent(new Event('auth:changed'))

  return { token, user }
}

/** Live Hostinger `es_admin.email` column rejects values longer than ~20 chars. */
export const REGISTER_EMAIL_MAX = 20

export async function register(req: RegisterRequest): Promise<{ userId: number | string }> {
  // Hostinger Shopping-Cart register:
  // POST …/Shopping-Cart/public/api/register
  // DB columns: name, email, mobile, password
  const email = req.email.trim()
  const mobile = (req.mobile || req.phone || '').replace(/\D/g, '')

  if (email.length > REGISTER_EMAIL_MAX) {
    throw new Error(
      `Email is too long for the server (max ${REGISTER_EMAIL_MAX} characters). Please use a shorter email.`,
    )
  }

  const payload: Record<string, string> = {
    name: req.name.trim(),
    email,
    password: req.password,
  }
  if (mobile) payload.mobile = mobile

  const res = await apiClient.post(REGISTER_URL, payload, {
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
  })
  const data = (res.data ?? {}) as Record<string, unknown>

  if (data.status === false) {
    const raw = String(data.message || data.error || 'Registration failed. Please try again.')
    if (/Data too long for column 'email'/i.test(raw)) {
      throw new Error(
        `Email is too long for the server (max ${REGISTER_EMAIL_MAX} characters). Please use a shorter email.`,
      )
    }
    throw new Error(raw)
  }

  return { userId: (data.user_id as number | string) ?? req.email }
}

export async function logout(): Promise<void> {
  try {
    await apiClient.post('/api/logout')
  } catch {
    // ignore network logout failures
  } finally {
    window.localStorage.removeItem('access_token')
    window.localStorage.removeItem('auth_user')
    window.dispatchEvent(new Event('auth:changed'))
  }
}
