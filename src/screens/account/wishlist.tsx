'use client'

import { useCallback, useEffect, useState } from 'react'
import { LuHeart, LuShoppingBag, LuTrash2 } from 'react-icons/lu'
import NavbarOne from '@/components/navbar/navbar-one'
import FooterOne from '@/components/footer/footer-one'
import ScrollToTop from '@/components/scroll-to-top'
import { Link } from '@/lib/router'
import { blankPhoto } from '@/lib/blank-photo'
import { addToCart } from '@/api/cart.api'
import {
  getWishlist,
  removeFromWishlist,
  type WishlistState,
} from '@/api/wishlist.api'
import type { Product } from '@/api/products'

function hasToken() {
  try {
    return Boolean(window.localStorage.getItem('access_token'))
  } catch {
    return false
  }
}

function WishlistCard({
  item,
  busy,
  onRemove,
  onAdd,
}: {
  item: Product
  busy: boolean
  onRemove: () => void
  onAdd: () => void
}) {
  const [photo, setPhoto] = useState(item.image || blankPhoto)

  useEffect(() => {
    setPhoto(item.image || blankPhoto)
  }, [item.image])

  return (
    <article className="nf-wish-card">
      <div className="nf-wish-media">
        <Link to={`/product-details/${item.id}`} aria-label={item.name}>
          <img
            src={photo}
            alt=""
            onError={() => setPhoto(blankPhoto)}
          />
        </Link>
        <button
          type="button"
          className="nf-wish-remove"
          aria-label={`Remove ${item.name} from wishlist`}
          disabled={busy}
          onClick={onRemove}
        >
          <LuTrash2 size={15} aria-hidden />
        </button>
      </div>
      <div className="nf-wish-body">
        <h3>
          <Link to={`/product-details/${item.id}`}>{item.name}</Link>
        </h3>
        <p className="nf-wish-price">{item.price}</p>
        <button
          type="button"
          className="nf-wish-cart"
          disabled={busy}
          onClick={onAdd}
        >
          <LuShoppingBag size={15} aria-hidden />
          Add to cart
        </button>
      </div>
    </article>
  )
}

export default function WishlistPage() {
  const [authed, setAuthed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<Product[]>([])
  const [busyId, setBusyId] = useState<number | null>(null)
  const [note, setNote] = useState('')

  const applyState = useCallback((state: WishlistState) => {
    setItems(state.products)
  }, [])

  const load = useCallback(async () => {
    if (!hasToken()) {
      setAuthed(false)
      setItems([])
      setLoading(false)
      return
    }
    setAuthed(true)
    setLoading(true)
    try {
      const state = await getWishlist()
      applyState(state)
    } catch {
      setNote('Could not load wishlist.')
    } finally {
      setLoading(false)
    }
  }, [applyState])

  useEffect(() => {
    load()
    const onAuth = () => load()
    const onWish = () => {
      if (!hasToken()) return
      getWishlist().then(applyState).catch(() => undefined)
    }
    window.addEventListener('auth:changed', onAuth)
    window.addEventListener('wishlist:changed', onWish)
    return () => {
      window.removeEventListener('auth:changed', onAuth)
      window.removeEventListener('wishlist:changed', onWish)
    }
  }, [load, applyState])

  const removeItem = async (productId: number) => {
    if (busyId) return
    setBusyId(productId)
    setNote('')
    const prev = items
    setItems((list) => list.filter((item) => item.id !== productId))
    try {
      const state = await removeFromWishlist(productId)
      if (state.products.length) applyState(state)
      setNote('Removed from wishlist')
    } catch {
      setItems(prev)
      setNote('Could not remove item')
    } finally {
      setBusyId(null)
    }
  }

  const addItem = async (productId: number) => {
    if (busyId) return
    setBusyId(productId)
    setNote('')
    try {
      await addToCart(productId, 1)
      setNote('Added to cart')
    } catch {
      setNote('Please sign in to add items to cart')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="nf-wish-page">
      <NavbarOne />

      <main className="nf-wish">
        <header className="nf-wish-head">
          <p className="nf-wish-kicker">Saved for later</p>
          <h1>My Wishlist</h1>
          <p className="nf-wish-sub">
            {loading
              ? 'Loading your saved products…'
              : !authed
                ? 'Sign in to see products you have saved.'
                : items.length
                  ? `${items.length} ${items.length === 1 ? 'product' : 'products'} saved`
                  : 'No products saved yet.'}
          </p>
        </header>

        {note ? <p className="nf-wish-note" role="status">{note}</p> : null}

        {!authed ? (
          <div className="nf-wish-empty">
            <LuHeart size={42} aria-hidden />
            <h2>Sign in to use wishlist</h2>
            <p>Save ghee, atta, pickles, and snacks to find them quickly next time.</p>
            <Link to={`/login?returnUrl=${encodeURIComponent('/wishlist')}`} className="nf-wish-cta">
              Sign in
            </Link>
          </div>
        ) : loading ? (
          <div className="nf-wish-grid" aria-hidden>
            {Array.from({ length: 4 }, (_, index) => (
              <div key={index} className="nf-wish-skel" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="nf-wish-empty">
            <LuHeart size={42} aria-hidden />
            <h2>Your wishlist is empty</h2>
            <p>Browse the shop and tap the heart on products you love.</p>
            <Link to="/" className="nf-wish-cta">
              Continue shopping
            </Link>
          </div>
        ) : (
          <div className="nf-wish-grid">
            {items.map((item) => (
              <WishlistCard
                key={item.id}
                item={item}
                busy={busyId === item.id}
                onRemove={() => removeItem(item.id)}
                onAdd={() => addItem(item.id)}
              />
            ))}
          </div>
        )}
      </main>

      <FooterOne />
      <ScrollToTop />
    </div>
  )
}
