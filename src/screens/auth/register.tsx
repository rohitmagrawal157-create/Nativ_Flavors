'use client'

import { useState } from 'react'
import { LuArrowRight, LuEye, LuEyeOff, LuLock, LuMail, LuSmartphone, LuUser } from 'react-icons/lu'
import NavbarOne from '@/components/navbar/navbar-one'
import FooterOne from '@/components/footer/footer-one'
import ScrollToTop from '@/components/scroll-to-top'
import SiteLogo from '@/components/brand/site-logo'
import { Link, useNavigate, useSearchParams } from '@/lib/router'
import { REGISTER_EMAIL_MAX, register as apiRegister } from '@/api/auth.api'
import { ApiError } from '@/api/http'

export default function Register() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const returnUrl = searchParams.get('returnUrl')
    ? decodeURIComponent(searchParams.get('returnUrl')!)
    : ''

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [mobile, setMobile] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [agreeTerms, setAgreeTerms] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')

    if (!fullName.trim()) {
      setError('Full name is required.')
      return
    }
    if (!email.trim()) {
      setError('Email is required.')
      return
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError('Please enter a valid email address.')
      return
    }
    if (email.trim().length > REGISTER_EMAIL_MAX) {
      setError(
        `Email is too long for the server (max ${REGISTER_EMAIL_MAX} characters). Try a shorter address.`,
      )
      return
    }
    if (!mobile.trim()) {
      setError('Mobile number is required.')
      return
    }
    if (!/^\d{10}$/.test(mobile.replace(/\D/g, ''))) {
      setError('Please enter a valid 10-digit mobile number.')
      return
    }
    if (!password.trim()) {
      setError('Password is required.')
      return
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    if (!agreeTerms) {
      setError('Please agree to the Terms & Privacy Policy.')
      return
    }

    setLoading(true)
    try {
      await apiRegister({
        name: fullName.trim(),
        email: email.trim(),
        password,
        mobile: mobile.replace(/\D/g, ''),
      })
      const loginPath = returnUrl
        ? `/login?returnUrl=${encodeURIComponent(returnUrl)}`
        : '/login'
      navigate(loginPath, { replace: true })
    } catch (err: unknown) {
      const message =
        (err instanceof ApiError && err.message) ||
        (err as { message?: string })?.message ||
        'Registration failed. Please try again.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  const loginHref = returnUrl
    ? `/login?returnUrl=${encodeURIComponent(returnUrl)}`
    : '/login'

  return (
    <div className="nf-auth-page">
      <NavbarOne />

      <main className="nf-auth">
        <aside className="nf-auth-panel nf-auth-panel--signup" aria-hidden="true">
          <div className="nf-auth-logo">
            <SiteLogo size={124} />
          </div>
          <div className="nf-auth-panel-inner">
            <p className="nf-auth-brand">Native Flavours</p>
            <h1>Join the Native Flavours family</h1>
            <p className="nf-auth-lede">
              Create an account for pure ghee, atta, sweeteners, and traditional homemade staples.
            </p>
            <ul className="nf-auth-points">
              <li>Track orders easily</li>
              <li>Save favourites for later</li>
              <li>Faster checkout next time</li>
            </ul>
          </div>
        </aside>

        <section className="nf-auth-form-wrap">
          <div className="nf-auth-form">
            <p className="nf-auth-kicker">Sign up</p>
            <h2>Create your account</h2>
            <p className="nf-auth-sub">A few details and you are ready to shop.</p>

            <form onSubmit={handleSubmit} noValidate>
              <label className="nf-auth-label" htmlFor="reg-name">Full name</label>
              <div className="nf-auth-field">
                <LuUser size={16} aria-hidden />
                <input
                  id="reg-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                />
              </div>

              <label className="nf-auth-label" htmlFor="reg-email">Email</label>
              <div className="nf-auth-field">
                <LuMail size={16} aria-hidden />
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  maxLength={REGISTER_EMAIL_MAX}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@mail.com"
                />
              </div>
              <p className="nf-auth-hint">
                Max {REGISTER_EMAIL_MAX} characters (server limit).
                {email.trim() ? ` ${email.trim().length}/${REGISTER_EMAIL_MAX}` : ''}
              </p>

              <label className="nf-auth-label" htmlFor="reg-mobile">Mobile</label>
              <div className="nf-auth-field">
                <LuSmartphone size={16} aria-hidden />
                <input
                  id="reg-mobile"
                  type="tel"
                  autoComplete="tel"
                  inputMode="numeric"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="10-digit mobile number"
                />
              </div>

              <label className="nf-auth-label" htmlFor="reg-password">Password</label>
              <div className="nf-auth-field">
                <LuLock size={16} aria-hidden />
                <input
                  id="reg-password"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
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

              <label className="nf-auth-check">
                <input
                  type="checkbox"
                  checked={agreeTerms}
                  onChange={(e) => setAgreeTerms(e.target.checked)}
                />
                <span>
                  I agree to the{' '}
                  <Link to="/terms-and-conditions">Terms</Link>
                  {' '}and{' '}
                  <Link to="/privacy-policy">Privacy Policy</Link>
                </span>
              </label>

              {error ? <p className="nf-auth-error" role="alert">{error}</p> : null}

              <button type="submit" className="nf-auth-submit" disabled={loading}>
                {loading ? 'Creating account…' : 'Create account'}
                {!loading ? <LuArrowRight size={16} aria-hidden /> : null}
              </button>
            </form>

            <p className="nf-auth-switch">
              Already have an account?{' '}
              <Link to={loginHref}>Sign in</Link>
            </p>
          </div>
        </section>
      </main>

      <FooterOne />
      <ScrollToTop />
    </div>
  )
}
