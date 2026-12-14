import { useCallback, useEffect, useState } from 'react'

export interface AuthUser {
  id: string | number
  name: string
  email: string
  phone?: string
}

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(() => {
    try {
      const token = localStorage.getItem('access_token')
      const raw = localStorage.getItem('auth_user')
      if (token && raw) setUser(JSON.parse(raw) as AuthUser)
      else setUser(null)
    } catch {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'access_token' || event.key === 'auth_user') refresh()
    }
    const onAuth = () => refresh()
    window.addEventListener('storage', onStorage)
    window.addEventListener('auth:changed', onAuth)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('auth:changed', onAuth)
    }
  }, [refresh])

  return { user, isAuth: !!user, loading, refresh }
}
