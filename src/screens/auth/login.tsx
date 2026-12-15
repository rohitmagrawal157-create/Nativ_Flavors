'use client'

import { useState } from 'react'
import { LuArrowRight, LuEye, LuEyeOff, LuLock, LuMail } from 'react-icons/lu'
import NavbarOne from '@/components/navbar/navbar-one'
import FooterOne from '@/components/footer/footer-one'
import ScrollToTop from '@/components/scroll-to-top'
import SiteLogo from '@/components/brand/site-logo'
import { Link, useNavigate, useSearchParams } from '@/lib/router'
import { login as apiLogin } from '@/api/auth.api'
import { getOrCreateSessionId, setCartSessionId } from '@/api/cart.api'
import { useAuth } from '@/hooks/useAuth'

export default function Login() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const auth = useAuth()

  const returnUrl = searchParams.get('returnUrl')
    ? decodeURIComponent(searchParams.get('returnUrl')!)
    : '/'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')

    if (!email.trim()) {
      setError('Email is required.')
      return
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError('Enter a valid email address.')
      return
    }
    if (!password.trim()) {
      setError('Password is required.')
      return
    }

    setLoading(true)
    try {
      const sessionId = getOrCreateSessionId()
      await apiLogin({ email: email.trim(), password }, sessionId)

      const existingSession =
        window.localStorage.getItem('SessionId') ||
        window.localStorage.getItem('session-id')
      if (existingSession) setCartSessionId(existingSession)

      auth.refresh()
      window.dispatchEvent(new Event('cart:changed'))
      navigate(returnUrl, { replace: true })
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data?.message ||
        (err as { message?: string })?.message ||
        'Invalid email or password. Please try again.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  const registerHref = returnUrl && returnUrl !== '/'
    ? `/register?returnUrl=${encodeURIComponent(returnUrl)}`
    : '/register'

  return (
    <div className="nf-auth-page">
      <NavbarOne />

      <main className="nf-auth">
        <aside className="nf-auth-panel" aria-hidden="true">
          <div className="nf-auth-logo">
            <SiteLogo size={124} />
          </div>
          <div className="nf-auth-panel-inner">
            <p className="nf-auth-brand">Native Flavours</p>
            <h1>Welcome back to organic homemade traditions</h1>
            <p className="nf-auth-lede">
              Sign in to manage orders, save favourites, and shop pure desi staples.
            </p>
          </div>
        </aside>

        <section className="nf-auth-form-wrap">
          <div className="nf-auth-form">
            <p className="nf-auth-kicker">Sign in</p>
            <h2>Log in to your account</h2>
            <p className="nf-auth-sub">Use the email and password for your Native Flavours account.</p>

            <form onSubmit={handleSubmit} noValidate>
              <label className="nf-auth-label" htmlFor="login-email">Email</label>
              <div className="nf-auth-field">
                <LuMail size={16} aria-hidden />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>

              <label className="nf-auth-label" htmlFor="login-password">Password</label>
              <div className="nf-auth-field">
                <LuLock size={16} aria-hidden />
                <input
                  id="login-password"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Your password"
                />
                <button
                  type="button"
                  className="nf-auth-eye"
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPass((v) => !v)}
                >
                  {showPass ? <LuEyeOff size={16} /> : <LuEye size={16} />}
                </button>
              </div>

              {error ? <p className="nf-auth-error" role="alert">{error}</p> : null}

              <button type="submit" className="nf-auth-submit" disabled={loading}>
                {loading ? 'Signing in…' : 'Sign in'}
                {!loading ? <LuArrowRight size={16} aria-hidden /> : null}
              </button>
            </form>

            <p className="nf-auth-switch">
              New here?{' '}
              <Link to={registerHref}>Create an account</Link>
            </p>
          </div>
        </section>
      </main>

      <FooterOne />
      <ScrollToTop />
    </div>
  )
}
