'use client'

// src/components/product/layout-one.tsx — Native Flavours
// =============================================================================
//  v6.0 — Card redesigned to match the "New Products" screenshot:
//   · White card, 20px radius, soft border
//   · Square image with rounded corners (padded inside the card)
//   · Heart (top-left, white circle) + SALE badge (top-right, dark green)
//   · Weight pill (bottom-right of image) when a pack size is known
//   · Centered UPPERCASE name (always reserves 2 lines so rows align)
//   · Up to 2 bullet features, single-line with ellipsis
//   · Price row: ₹MRP (strike) + ₹PRICE/- + "-33% OFF" pill
//   · Full-width ADD TO CART button pinned to the bottom of every card
//
//  Fixes / behaviour changes:
//   · Quick View "Add to cart" used to add the chosen qty AND then call the
//     card's handler (which added 1 more). Now it adds the chosen qty once.
//   · No more invented MRP/discount (old code assumed 20% on "Sale" tags).
//     MRP + discount are shown only when the API really provides them.
//   · No more fake "(1,230 reviews)" / "Infinity Print & Signage" text.
//   · Accepts BOTH the old Item shape and the new ListingCardItem shape
//     (price: string | number, mrp / originalPrice, weight, features, reviews).
//   · Empty / broken image URLs are filtered and fall back to a placeholder.
//   · Wishlist + cart API calls are unchanged.
// =============================================================================

import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { GoStarFill } from 'react-icons/go'
import { LuEye, LuHeart, LuX } from 'react-icons/lu'
import { BsCheckLg } from 'react-icons/bs'
import { Link } from '@/lib/router'
import ProductHoverPhotos from '@/components/product/hover-photos'
import { addToCart } from '../../api/cart.api'
import { isWishlisted, isWishlistedAsync, toggleWishlist } from '../../api/wishlist.api'
import { blankPhoto } from '@/lib/blank-photo'

const placeholderImg = blankPhoto

// ── Item shape (supports old + new API mappers) ───────────────────────────────
interface Item {
  id: number
  name: string
  price: string | number
  image?: string
  images?: string[]
  tag?: string
  originalPrice?: string | number | null
  mrp?: number | null
  discount?: number | null
  weight?: string
  features?: string[]
  rating?: number | null
  reviews?: number | null
}

// ── Brand tokens ──────────────────────────────────────────────────────────────
const C = {
  forest: '#2F4A3A',
  forestDark: '#1E3328',
  forestMid: '#3D5C4A',
  ink: '#2B2F2C',
  body: '#4A524D',
  muted: '#8A948C',
  border: '#E6E2DA',
  milk: '#F6F3EE',
  star: '#E0A526',
  green: '#16A34A',
  red: '#B42318',
}

// ── Price helpers ─────────────────────────────────────────────────────────────
function parseNum(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  const match = String(value ?? '').match(/\d[\d,]*(?:\.\d+)?/)
  if (!match) return 0
  const n = parseFloat(match[0].replace(/,/g, ''))
  return Number.isFinite(n) ? n : 0
}

function rupee(n: number, suffix = ''): string {
  return `₹${n.toLocaleString('en-IN')}${suffix}`
}

// ── Small CSS (heart pop + toast), injected once ─────────────────────────────
let cssInjected = false
function injectCSS() {
  if (cssInjected || typeof document === 'undefined') return
  const s = document.createElement('style')
  s.id = 'nf-card-v6-styles'
  s.textContent = `
@keyframes nfPop{0%{transform:scale(1)}38%{transform:scale(1.4)}65%{transform:scale(0.9)}100%{transform:scale(1)}}
.nf-pop{animation:nfPop .36s cubic-bezier(.36,.07,.19,.97) both}
@keyframes nfTin{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:translateY(0)}}
@keyframes nfTout{from{opacity:1}to{opacity:0}}
.nf-tin{animation:nfTin .2s ease forwards}
.nf-tout{animation:nfTout .45s ease 1.9s forwards}
`
  document.head.appendChild(s)
  cssInjected = true
}

// ── Pricing derived from an item (single source of truth) ────────────────────
function getPricing(item: Item) {
  const price = parseNum(item.price)
  const mrpNum = parseNum(item.mrp ?? item.originalPrice ?? 0)
  const hasMrp = price > 0 && mrpNum > price
  const apiDisc = Number(item.discount)
  const discount = hasMrp
    ? Math.round(((mrpNum - price) / mrpNum) * 100)
    : Number.isFinite(apiDisc) && apiDisc > 0
      ? Math.round(apiDisc)
      : 0
  return {
    price,
    mrp: hasMrp ? mrpNum : 0,
    hasMrp,
    discount: discount > 0 ? discount : 0,
    saving: hasMrp ? Math.round(mrpNum - price) : 0,
  }
}

// ── Proper title: "REAL TOMATO KETCHUP" → "Real Tomato Ketchup" ──────────────
// Only touches names that are fully upper-case; mixed-case names are kept as-is.
const SMALL_WORDS = new Set(['and', 'or', 'of', 'the', 'in', 'with', 'for', 'a', 'an', 'to'])
function properTitle(name: string): string {
  const raw = (name ?? '').trim()
  if (!raw || raw !== raw.toUpperCase()) return raw
  return raw
    .toLowerCase()
    .split(/(\s+)/)
    .map((part, i) =>
      /^\s+$/.test(part) || (i > 0 && SMALL_WORDS.has(part))
        ? part
        : part.charAt(0).toUpperCase() + part.slice(1),
    )
    .join('')
}

// ── Badge label ───────────────────────────────────────────────────────────────
// The API "tag" is often a long category (e.g. "MORNING SNACKS (BREAKFAST)").
// That is not a badge, so only short promo words are shown; otherwise we fall
// back to "Sale" when there is a discount, or no badge at all.
function badgeLabel(tag: string | undefined, discount: number): string {
  const t = (tag ?? '').trim()
  const looksLikePromo = t.length > 0 && t.length <= 12 && !/[()]/.test(t) && t.split(/\s+/).length <= 2
  if (looksLikePromo) return t
  return discount > 0 ? 'Sale' : ''
}

// ── Quick View modal ──────────────────────────────────────────────────────────
function QV({
  item, wished, busy, cartAdded, onClose, onCart, onWish,
}: {
  item: Item
  wished: boolean
  busy: null | 'cart' | 'wishlist'
  cartAdded: boolean
  onClose(): void
  onCart(qty: number): Promise<void> | void
  onWish(): void
}) {
  const [quantity, setQuantity] = useState(1)
  const [adding, setAdding] = useState(false)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  const p = getPricing(item)
  const image = item.images?.find(Boolean) || item.image || placeholderImg
  const rating = item.rating && item.rating > 0 ? item.rating : null
  const label = badgeLabel(item.tag, p.discount)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeRef.current() }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [])

  const handleAdd = async () => {
    if (adding) return
    setAdding(true)
    try {
      await onCart(quantity) // adds `quantity` exactly once
      setTimeout(() => closeRef.current(), 800)
    } finally {
      setAdding(false)
    }
  }

  const disabled = adding || busy === 'cart'

  return createPortal(
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={item.name}
      className="fixed inset-0 flex items-center justify-center p-4"
      style={{ zIndex: 99999, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(5px)', fontFamily: 'var(--font-sans)' }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92vh] w-full max-w-[920px] flex-col overflow-y-auto bg-white md:flex-row"
        style={{ borderRadius: 20, boxShadow: '0 24px 80px rgba(0,0,0,0.3)' }}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full border bg-white"
          style={{ borderColor: C.border, boxShadow: '0 2px 8px rgba(0,0,0,0.12)', cursor: 'pointer' }}
        >
          <LuX size={15} color={C.ink} />
        </button>

        {/* Image */}
        <div className="relative w-full shrink-0 bg-white md:w-[45%]" style={{ borderRadius: '20px 20px 0 0' }}>
          <img
            src={image}
            alt={item.name}
            onError={(e) => { (e.currentTarget as HTMLImageElement).src = placeholderImg }}
            className="block h-full w-full object-contain"
            style={{ aspectRatio: '1 / 1' }}
          />
          {label && (
            <span
              className="absolute left-3 top-3 text-white"
              style={{ background: C.forest, fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', padding: '6px 12px', borderRadius: 8 }}
            >
              {label}
            </span>
          )}
        </div>

        {/* Details */}
        <div className="flex flex-1 flex-col" style={{ padding: '32px 28px' }}>
          <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.16em', textTransform: 'uppercase', color: C.muted, marginBottom: 8 }}>
            Native Flavours
          </div>

          <h3 style={{ fontFamily: 'var(--font-serif), Georgia, "Times New Roman", serif', fontSize: 26, fontWeight: 600, color: C.ink, margin: '0 0 12px', lineHeight: 1.25, textTransform: 'none' }}>
            {properTitle(item.name)}
          </h3>

          {rating && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 3, marginBottom: 14 }}>
              {[1, 2, 3, 4, 5].map((s) => (
                <GoStarFill key={s} size={14} color={s <= Math.round(rating) ? C.star : '#E5E7EB'} />
              ))}
              <span style={{ fontSize: 13, fontWeight: 700, color: C.body, marginLeft: 5 }}>{rating.toFixed(1)}</span>
              {item.reviews ? <span style={{ fontSize: 12, color: C.muted }}>({item.reviews.toLocaleString('en-IN')} reviews)</span> : null}
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
            {p.hasMrp && (
              <span style={{ fontSize: 16, color: C.muted, textDecoration: 'line-through' }}>{rupee(p.mrp)}</span>
            )}
            <span style={{ fontSize: 30, fontWeight: 700, color: C.ink, lineHeight: 1 }}>{rupee(p.price, '/-')}</span>
            {p.discount > 0 && (
              <span style={{ background: C.forest, color: '#fff', fontSize: 12, fontWeight: 700, padding: '5px 10px', borderRadius: 999, textTransform: 'uppercase' }}>
                -{p.discount}% OFF
              </span>
            )}
          </div>
          {p.saving > 0 && (
            <p style={{ fontSize: 12, color: C.green, fontWeight: 600, margin: '0 0 8px' }}>You save {rupee(p.saving)}</p>
          )}

          {item.features && item.features.length > 0 && (
            <ul style={{ margin: '12px 0 0', paddingLeft: 18, color: C.body, fontSize: 14, lineHeight: 1.6 }}>
              {item.features.map((f) => <li key={f}>{f}</li>)}
            </ul>
          )}

          <hr style={{ border: 'none', borderTop: `1px solid ${C.border}`, margin: '18px 0' }} />

          <div style={{ display: 'flex', gap: 24, marginBottom: 20, flexWrap: 'wrap' }}>
            {item.weight && (
              <div>
                <div style={{ fontSize: 9, fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', color: C.muted, marginBottom: 4 }}>Pack</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: C.body }}>{item.weight}</div>
              </div>
            )}
            <div>
              <div style={{ fontSize: 9, fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', color: C.muted, marginBottom: 4 }}>SKU</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: C.body }}>NF-{String(item.id).padStart(5, '0')}</div>
            </div>
          </div>

          {/* Quantity */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
            <span style={{ fontSize: 9, fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', color: C.muted }}>Qty</span>
            <div style={{ display: 'flex', alignItems: 'center', border: `1px solid ${C.border}`, borderRadius: 24 }}>
              <button type="button" aria-label="Decrease quantity" onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                style={{ width: 36, height: 36, background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, color: C.ink }}>−</button>
              <span style={{ width: 36, textAlign: 'center', fontSize: 14, fontWeight: 600 }}>{quantity}</span>
              <button type="button" aria-label="Increase quantity" onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                style={{ width: 36, height: 36, background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, color: C.ink }}>+</button>
            </div>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: 12, marginBottom: 14 }}>
            <button
              type="button"
              onClick={handleAdd}
              disabled={disabled}
              style={{
                flex: 1, height: 48, border: 'none', borderRadius: 12, color: '#fff',
                background: cartAdded ? C.green : C.forest,
                fontSize: 14, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase',
                cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.7 : 1,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                transition: 'all .2s ease', fontFamily: 'var(--font-sans)',
              }}
            >
              {cartAdded ? <><BsCheckLg size={14} /> Added to Cart</> : 'Add to Cart'}
            </button>
            <button
              type="button"
              onClick={onWish}
              disabled={busy === 'wishlist'}
              aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
              style={{
                width: 48, height: 48, flexShrink: 0, borderRadius: '50%',
                border: `1.5px solid ${wished ? C.forest : C.border}`,
                background: wished ? C.forest : '#fff',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: busy === 'wishlist' ? 'not-allowed' : 'pointer',
                opacity: busy === 'wishlist' ? 0.6 : 1, transition: 'all .2s',
              }}
            >
              <LuHeart size={18} color={wished ? '#fff' : C.muted} fill={wished ? '#fff' : 'none'} />
            </button>
          </div>

          <Link
            to={`/product-details/${item.id}`}
            onClick={onClose}
            style={{ textAlign: 'center', fontSize: 12, color: C.muted, textDecoration: 'underline', textUnderlineOffset: 3 }}
          >
            View full product details →
          </Link>
        </div>
      </div>
    </div>,
    document.body,
  )
}

// ── Main card ─────────────────────────────────────────────────────────────────
export default function LayoutOne({ item }: { item: Item }) {
  injectCSS()

  const [wished, setWished] = useState(false)
  const [busy, setBusy] = useState<null | 'cart' | 'wishlist'>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [noticeOut, setNoticeOut] = useState(false)
  const [cartAdded, setCartAdded] = useState(false)
  const [heartKey, setHeartKey] = useState(0)
  const [qv, setQv] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const cartTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Wishlist init (server-verified, sync fallback)
  useEffect(() => {
    let alive = true
    try {
      isWishlistedAsync(item.id).then((v) => { if (alive) setWished(v) }).catch(() => {})
    } catch {
      try { const v = isWishlisted(item.id); if (alive) setWished(v) } catch { /* ignore */ }
    }
    return () => { alive = false }
  }, [item.id])

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
    if (cartTimer.current) clearTimeout(cartTimer.current)
  }, [])

  const toast = (msg: string) => {
    setNotice(msg)
    setNoticeOut(false)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      setNoticeOut(true)
      timer.current = setTimeout(() => setNotice(null), 480)
    }, 2000)
  }

  const handleWish = async () => {
    if (busy) return
    setBusy('wishlist')
    setHeartKey((k) => k + 1)
    try {
      const r = await toggleWishlist(item.id)
      const w = r.productIds.includes(item.id)
      setWished(w)
      toast(w ? '♥ Saved to wishlist' : 'Removed from wishlist')
    } catch {
      toast('Could not update wishlist')
    } finally {
      setBusy(null)
    }
  }

  const handleCart = async (qty = 1) => {
    if (busy) return
    setBusy('cart')
    try {
      await addToCart(item.id, qty)
      setCartAdded(true)
      toast('✓ Added to cart')
      if (cartTimer.current) clearTimeout(cartTimer.current)
      cartTimer.current = setTimeout(() => setCartAdded(false), 1600)
    } catch {
      toast('Could not add to cart')
    } finally {
      setBusy(null)
    }
  }

  const p = useMemo(() => getPricing(item), [item])
  const label = badgeLabel(item.tag, p.discount)
  const features = (item.features ?? []).filter(Boolean).slice(0, 2)

  // Image check: drop empty URLs, fall back to placeholder
  const photos = useMemo(() => {
    const list = (item.images ?? []).filter((src) => typeof src === 'string' && src.trim() !== '')
    if (list.length) return list
    return [item.image && item.image.trim() ? item.image : placeholderImg]
  }, [item.images, item.image])

  const toastIsError = !!notice && /could not/i.test(notice)

  return (
    <>
      {qv && (
        <QV
          item={item}
          wished={wished}
          busy={busy}
          cartAdded={cartAdded}
          onClose={() => setQv(false)}
          onCart={(qty) => handleCart(qty)}
          onWish={handleWish}
        />
      )}

      <article
        className="group relative flex h-full flex-col overflow-hidden bg-white transition-shadow duration-300 hover:shadow-[0_10px_30px_rgba(47,74,58,0.12)]"
        style={{ border: `1px solid ${C.border}`, borderRadius: 20, padding: 12, fontFamily: 'var(--font-sans)' }}
      >
        {/* Toast */}
        {notice && (
          <div
            role="status"
            className={`pointer-events-none absolute inset-x-0 top-0 z-50 select-none py-[7px] text-center text-[10px] font-bold uppercase leading-none tracking-[0.12em] text-white ${noticeOut ? 'nf-tout' : 'nf-tin'}`}
            style={{ background: toastIsError ? C.red : C.forestMid }}
          >
            {notice}
          </div>
        )}

        {/* ── IMAGE ZONE ── */}
        <div className="relative overflow-hidden bg-white" style={{ aspectRatio: '1 / 1', borderRadius: 14 }}>
          <Link to={`/product-details/${item.id}`} className="absolute inset-0 block" aria-label={item.name}>
            <ProductHoverPhotos images={photos} alt={item.name} />
          </Link>

          {/* Heart — top-left */}
          <button
            key={heartKey}
            type="button"
            onClick={handleWish}
            disabled={busy === 'wishlist'}
            aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
            aria-pressed={wished}
            className={`absolute left-[10px] top-[10px] z-30 flex h-[34px] w-[34px] items-center justify-center rounded-full transition-transform duration-200 ${heartKey > 0 ? 'nf-pop' : ''} ${busy === 'wishlist' ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:scale-110'}`}
            style={{
              background: wished ? C.forest : '#fff',
              border: `1px solid ${wished ? C.forest : C.border}`,
              boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
            }}
          >
            <LuHeart style={{ width: 16, height: 16 }} color={wished ? '#fff' : C.ink} fill={wished ? '#fff' : 'none'} />
          </button>

          {/* SALE / tag badge — top-right */}
          {label && (
            <span
              className="pointer-events-none absolute right-[10px] top-[10px] z-20 select-none text-white"
              style={{ background: C.forest, fontSize: 12, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', padding: '6px 11px', borderRadius: 7, lineHeight: 1 }}
            >
              {label}
            </span>
          )}

          {/* Weight pill — bottom-right */}
          {item.weight && (
            <span
              className="pointer-events-none absolute bottom-[10px] right-[10px] z-20 select-none text-white"
              style={{ background: C.forest, opacity: 0.95, fontSize: 13, fontWeight: 600, padding: '6px 13px', borderRadius: 999, lineHeight: 1 }}
            >
              {item.weight}
            </span>
          )}

          {/* Quick view — bottom-left (visible on hover / focus, always on touch) */}
          <button
            type="button"
            onClick={() => setQv(true)}
            aria-label="Quick view"
            className="absolute bottom-[10px] left-[10px] z-30 flex h-[32px] w-[32px] cursor-pointer items-center justify-center rounded-full opacity-0 transition-opacity duration-200 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
            style={{ background: '#fff', border: `1px solid ${C.border}`, boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}
          >
            <LuEye style={{ width: 15, height: 15 }} color={C.ink} />
          </button>
        </div>
        {/* ── END IMAGE ZONE ── */}

        {/* ── INFO ZONE ── */}
        <div className="flex flex-1 flex-col" style={{ padding: '14px 4px 0' }}>
          {/* Name — always reserves two lines so every card lines up */}
          <Link to={`/product-details/${item.id}`} className="block text-center no-underline">
            <h5
              title={item.name}
              style={{
                margin: 0,
                minHeight: '2.6em',
                fontFamily: 'var(--font-serif), Georgia, "Times New Roman", serif',
                fontSize: 20,
                fontWeight: 600,
                lineHeight: 1.3,
                letterSpacing: '0',
                textTransform: 'none',
                color: C.ink,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {properTitle(item.name)}
            </h5>
          </Link>

          {/* Features */}
          {features.length > 0 && (
            <ul style={{ listStyle: 'none', margin: '10px 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {features.map((f) => (
                <li key={f} style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 14, lineHeight: 1.3, color: C.body, minWidth: 0 }}>
                  <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: C.ink, flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={f}>{f}</span>
                </li>
              ))}
            </ul>
          )}

          {/* Price row */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
            {p.hasMrp && (
              <span style={{ fontSize: 14, fontWeight: 500, color: C.muted, textDecoration: 'line-through' }}>{rupee(p.mrp)}</span>
            )}
            <span style={{ fontSize: 22, fontWeight: 700, color: C.ink, lineHeight: 1 }}>{rupee(p.price, '/-')}</span>
            {p.discount > 0 && (
              <span
                style={{ background: C.forest, color: '#fff', fontSize: 11, fontWeight: 700, padding: '5px 9px', borderRadius: 999, lineHeight: 1, textTransform: 'uppercase', whiteSpace: 'nowrap' }}
              >
                -{p.discount}% OFF
              </span>
            )}
          </div>

          {/* Spacer: pushes the button to the bottom but keeps a minimum gap */}
          <div aria-hidden="true" style={{ flex: 1, minHeight: 16 }} />

          {/* Add to cart — pinned to the bottom so all buttons align */}
          <button
            type="button"
            onClick={() => handleCart()}
            disabled={busy === 'cart'}
            aria-label={`Add ${item.name} to cart`}
            className="w-full"
            style={{
              minHeight: 44,
              marginBottom: 2,
              border: 'none',
              borderRadius: 10,
              background: cartAdded ? C.green : C.forest,
              color: '#fff',
              fontFamily: 'var(--font-sans)',
              fontSize: 14,
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              cursor: busy === 'cart' ? 'not-allowed' : 'pointer',
              opacity: busy === 'cart' ? 0.7 : 1,
              transition: 'background .2s ease, opacity .2s ease, transform .15s ease',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
            onMouseEnter={(e) => { if (!cartAdded && busy !== 'cart') e.currentTarget.style.background = C.forestDark }}
            onMouseLeave={(e) => { if (!cartAdded) e.currentTarget.style.background = C.forest }}
          >
            {cartAdded ? <><BsCheckLg size={14} /> Added</> : 'Add to Cart'}
          </button>
        </div>
        {/* ── END INFO ZONE ── */}
      </article>
    </>
  )
}