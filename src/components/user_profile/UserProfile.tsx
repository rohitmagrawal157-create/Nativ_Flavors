'use client'

import { useState } from 'react'
import { LuClipboardCheck, LuHeart, LuLogOut, LuShoppingBag, LuUser } from 'react-icons/lu'
import NavbarOne from '@/components/navbar/navbar-one'
import FooterOne from '@/components/footer/footer-one'
import ScrollToTop from '@/components/scroll-to-top'
import { Link, useNavigate } from '@/lib/router'
import { logout } from '@/api/auth.api'
import { useAuth } from '@/hooks/useAuth'

export default function UserProfile() {
  const navigate = useNavigate()
  const { user, isAuth, loading } = useAuth()
  const [signingOut, setSigningOut] = useState(false)

  const signOut = async () => {
    if (signingOut) return
    setSigningOut(true)
    try {
      await logout()
      navigate('/login')
    } finally {
      setSigningOut(false)
    }
  }

  const initial = (user?.name || user?.email || 'N').trim().charAt(0).toUpperCase()

  return (
    <div className="nf-profile-page">
      <NavbarOne />
      <main className="nf-profile">
        <header className="nf-profile-head">
          <p className="nf-profile-kicker">Account</p>
          <h1>My profile</h1>
        </header>

        {loading ? (
          <div className="nf-profile-skel" aria-hidden />
        ) : !isAuth || !user ? (
          <section className="nf-profile-card nf-profile-empty">
            <LuUser size={36} aria-hidden />
            <h2>Sign in to view your profile</h2>
            <p>Orders, wishlist, and checkout stay tied to your Native Flavours account.</p>
            <Link to={`/login?returnUrl=${encodeURIComponent('/my-profile')}`} className="nf-profile-cta">
              Sign in
            </Link>
          </section>
        ) : (
          <div className="nf-profile-layout">
            <section className="nf-profile-card">
              <div className="nf-profile-id">
                <span className="nf-profile-avatar" aria-hidden>{initial}</span>
                <div>
                  <h2>{user.name || 'Native Flavours customer'}</h2>
                  <p>{user.email}</p>
                </div>
              </div>
              <dl className="nf-profile-details">
                <div>
                  <dt>Name</dt>
                  <dd>{user.name || '—'}</dd>
                </div>
                <div>
                  <dt>Email</dt>
                  <dd>{user.email || '—'}</dd>
                </div>
                <div>
                  <dt>Mobile</dt>
                  <dd>{user.phone || 'Not added'}</dd>
                </div>
              </dl>
              <button type="button" className="nf-profile-signout" disabled={signingOut} onClick={signOut}>
                <LuLogOut size={16} aria-hidden />
                {signingOut ? 'Signing out…' : 'Sign out'}
              </button>
            </section>

            <section className="nf-profile-card">
              <h2>Your shop</h2>
              <div className="nf-profile-links">
                <Link to="/wishlist">
                  <LuHeart size={18} aria-hidden />
                  Wishlist
                </Link>
                <Link to="/cart">
                  <LuShoppingBag size={18} aria-hidden />
                  Cart and checkout
                </Link>
              </div>
            </section>
          </div>
        )}
      </main>
      <FooterOne />
      <ScrollToTop />
    </div>
  )
}
