'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LuClipboardCheck, LuEye, LuPackage, LuX } from 'react-icons/lu'
import NavbarOne from '@/components/navbar/navbar-one'
import FooterOne from '@/components/footer/footer-one'
import ScrollToTop from '@/components/scroll-to-top'
import { Link } from '@/lib/router'
import { blankPhoto } from '@/lib/blank-photo'
import {
  fetchMyOrders,
  fetchOrderDetails,
  type Order,
  type OrderDetailItem,
} from '@/api/orders.api'

// ─── Settings ───────────────────────────────────────────────────────────────
const PAGE_SIZE = 10
const SHOP_HREF = '/'

// ─── Filters ────────────────────────────────────────────────────────────────
type FilterKey = 'all' | 'active' | 'completed' | 'cancelled'
const FILTERS: Array<{ key: FilterKey; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'In progress' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
]

// ─── Helpers ────────────────────────────────────────────────────────────────
function hasToken() {
  try {
    return Boolean(window.localStorage.getItem('access_token'))
  } catch {
    return false
  }
}

function fmtINR(n: number) {
  const value = Number(n)
  if (!Number.isFinite(value)) return '₹0'
  return `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
}

function formatDate(value: string) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

function timeOf(value: string) {
  const t = Date.parse(value)
  return Number.isNaN(t) ? 0 : t
}

function label(value: string) {
  const v = String(value ?? '').trim()
  return v ? v.charAt(0).toUpperCase() + v.slice(1).toLowerCase() : '—'
}

type StatusGroup = 'pending' | 'shipped' | 'completed' | 'cancelled' | 'other'
function statusGroup(status: string): StatusGroup {
  const s = String(status ?? '').trim().toLowerCase()
  if (['completed', 'complete', 'delivered'].includes(s)) return 'completed'
  if (['cancelled', 'canceled', 'cancel', 'rejected'].includes(s)) return 'cancelled'
  if (['shipped', 'dispatched', 'out for delivery', 'in transit'].includes(s)) return 'shipped'
  if (['pending', 'confirmed', 'processing', 'placed'].includes(s)) return 'pending'
  return 'other'
}

type PayGroup = 'paid' | 'pending' | 'failed' | 'other'
function payGroup(value: string): PayGroup {
  const s = String(value ?? '').trim().toLowerCase()
  if (['paid', 'success', 'successful', 'captured'].includes(s)) return 'paid'
  if (['pending', 'unpaid', 'created', 'initiated'].includes(s)) return 'pending'
  if (['failed', 'failure', 'cancelled', 'canceled'].includes(s)) return 'failed'
  return 'other'
}

function matchesFilter(order: Order, key: FilterKey) {
  if (key === 'all') return true
  const group = statusGroup(order.status)
  if (key === 'active') return group === 'pending' || group === 'shipped'
  return group === key
}

function errorText(err: any) {
  const m = err?.response?.data?.message
  if (Array.isArray(m)) return m.join('. ')
  if (typeof m === 'string' && m.trim()) return m
  return 'We could not load your orders. Please try again.'
}

function itemsFromOrder(order: Order): OrderDetailItem[] {
  return (order.products ?? []).map((product) => ({
    orderId: Number(order.id) || 0,
    productId: product.productId,
    variantId: null,
    quantity: product.quantity,
    price: product.price,
    productName: product.productName,
    productDetails: '',
    image: product.image,
  }))
}

// blankPhoto toot jaye to bhi loop na bane
function fallbackImg(e: React.SyntheticEvent<HTMLImageElement>) {
  const img = e.currentTarget
  img.onerror = null
  img.src = blankPhoto
}

// ─── Chips ──────────────────────────────────────────────────────────────────
function StatusChip({ status }: { status: string }) {
  return <span className={`nf-orders-chip is-${statusGroup(status)}`}>{label(status)}</span>
}

function PayChip({ status }: { status: string }) {
  if (!status) return null
  return <span className={`nf-orders-chip nf-orders-chip--pay is-pay-${payGroup(status)}`}>Payment: {label(status)}</span>
}

// ─── Details modal ──────────────────────────────────────────────────────────
function OrderDetailModal({
  order,
  items,
  loading,
  note,
  onClose,
}: {
  order: Order
  items: OrderDetailItem[]
  loading: boolean
  note: string
  onClose: () => void
}) {
  const cardRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
        return
      }
      if (e.key !== 'Tab') return
      const nodes = cardRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
      if (!nodes || nodes.length === 0) return
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  return (
    <div className="nf-orders-modal" role="dialog" aria-modal="true" aria-labelledby="nf-orders-modal-title">
      <div className="nf-orders-modal-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="nf-orders-modal-card" ref={cardRef}>
        <header className="nf-orders-modal-head">
          <div>
            <p className="nf-orders-kicker">Order details</p>
            <h2 id="nf-orders-modal-title">Order #{order.id}</h2>
            <p className="nf-orders-modal-date">{formatDate(order.createdAt)}</p>
          </div>
          <button type="button" ref={closeRef} className="nf-orders-icon-btn" aria-label="Close order details" onClick={onClose}>
            <LuX size={18} aria-hidden="true" />
            </button>
        </header>

        <div className="nf-orders-modal-body">
          {note ? <p className="nf-orders-inline-note" role="status">{note}</p> : null}

          {loading ? (
            <div role="status" aria-busy="true">
              <span className="nf-orders-sr">Loading order details</span>
              <div className="nf-orders-detail-skel" aria-hidden="true">
                <span /><span /><span />
              </div>
            </div>
          ) : items.length === 0 ? (
            <p className="nf-orders-empty-line">No items found for this order.</p>
          ) : (
            <ul className="nf-orders-detail-list">
              {items.map((item, index) => {
                const href = item.productId ? `/product-details/${item.productId}` : ''
                const body = (
                  <>
                    <img src={item.image || blankPhoto} alt="" loading="lazy" onError={fallbackImg} />
                    <div className="nf-orders-detail-text">
                      <strong>{item.productName}</strong>
                      {item.productDetails ? <p>{item.productDetails}</p> : null}
                      <span>{item.quantity} × {fmtINR(item.price)}</span>
                    </div>
                  </>
                )
                return (
                  <li key={`${item.productId}-${item.variantId ?? ''}-${index}`}>
                    {href ? (
                      <Link to={href} className="nf-orders-detail-link" onClick={onClose}>{body}</Link>
                    ) : (
                      <div className="nf-orders-detail-link">{body}</div>
                    )}
                    <em>{fmtINR(item.price * item.quantity)}</em>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <footer className="nf-orders-modal-foot">
          <PayChip status={order.paymentStatus} />
          <span className="nf-orders-total">
            Total <strong>{fmtINR(order.total)}</strong>
          </span>
        </footer>
      </div>
    </div>
  )
}

// ─── Page ───────────────────────────────────────────────────────────────────
export default function OrderHistoryPage() {
  const [authed, setAuthed] = useState(false)
  const [sessionExpired, setSessionExpired] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [orders, setOrders] = useState<Order[]>([])
  const [filter, setFilter] = useState<FilterKey>('all')
  const [visible, setVisible] = useState(PAGE_SIZE)

  const [modalOrder, setModalOrder] = useState<Order | null>(null)
  const [modalItems, setModalItems] = useState<OrderDetailItem[]>([])
  const [modalLoading, setModalLoading] = useState(false)
  const [modalNote, setModalNote] = useState('')

  const requestId = useRef(0)
  const detailId = useRef(0)
  const lastTrigger = useRef<HTMLElement | null>(null)

  const load = useCallback(async () => {
    const id = ++requestId.current
    if (!hasToken()) {
      setAuthed(false)
      setOrders([])
      setError('')
      setLoading(false)
      return
    }
    setAuthed(true)
    setLoading(true)
    setError('')
    setSessionExpired(false)
    try {
      const data = await fetchMyOrders()
      if (id !== requestId.current) return
      setOrders(Array.isArray(data) ? data : [])
    } catch (err: any) {
      if (id !== requestId.current) return
      console.warn('[OrderHistory] Could not load orders:', err?.message)
      if (err?.response?.status === 401) {
        setAuthed(false)
        setSessionExpired(true)
        setOrders([])
        try {
          window.localStorage.removeItem('access_token')
          window.localStorage.removeItem('auth_user')
          window.dispatchEvent(new Event('auth:changed'))
        } catch {
          /* ignore */
        }
      } else {
        setOrders([])
        setError(errorText(err))
      }
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    document.title = 'Order history | Native Flavours'
    const robots = document.createElement('meta')
    robots.name = 'robots'
    robots.content = 'noindex'
    document.head.appendChild(robots)
    return () => robots.remove()
  }, [])

  useEffect(() => {
    load()
    const onAuth = () => load()
    window.addEventListener('auth:changed', onAuth)
    return () => {
      requestId.current += 1
      window.removeEventListener('auth:changed', onAuth)
    }
  }, [load])

  // Naye orders upar
  const sorted = useMemo(
    () => [...orders].sort((a, b) => timeOf(b.createdAt) - timeOf(a.createdAt)),
    [orders],
  )

  const counts = useMemo(() => {
    const result: Record<FilterKey, number> = { all: 0, active: 0, completed: 0, cancelled: 0 }
    for (const order of sorted) {
      for (const f of FILTERS) if (matchesFilter(order, f.key)) result[f.key] += 1
    }
    return result
  }, [sorted])

  const filtered = useMemo(() => sorted.filter((o) => matchesFilter(o, filter)), [sorted, filter])
  const shown = filtered.slice(0, visible)

  const changeFilter = (key: FilterKey) => {
    setFilter(key)
    setVisible(PAGE_SIZE)
  }

  const openDetails = async (order: Order, trigger: HTMLElement | null) => {
    lastTrigger.current = trigger
    const id = ++detailId.current
    setModalOrder(order)
    setModalItems([])
    setModalNote('')
    setModalLoading(true)
    try {
      const details = await fetchOrderDetails(order.id)
      if (id !== detailId.current) return
      setModalItems(details.length ? details : itemsFromOrder(order))
    } catch {
      if (id !== detailId.current) return
      setModalItems(itemsFromOrder(order))
      setModalNote('Some details could not be loaded, so we are showing the items from your order summary.')
    } finally {
      if (id === detailId.current) setModalLoading(false)
    }
  }

  const closeModal = useCallback(() => {
    detailId.current += 1
    setModalOrder(null)
    window.setTimeout(() => lastTrigger.current?.focus(), 0)
  }, [])

  const subText = loading
    ? 'Loading your orders…'
    : !authed
      ? 'Sign in to see orders placed with Native Flavours.'
      : error
        ? 'We could not load your orders.'
        : orders.length
          ? `${orders.length} ${orders.length === 1 ? 'order' : 'orders'} on your account`
          : 'You have not placed any orders yet.'

  return (
    <div className="nf-orders-page">
      <NavbarOne />

      <main className="nf-orders">
        <nav aria-label="Breadcrumb" className="nf-orders-crumb">
          <Link to="/">Home</Link> <span aria-hidden="true">/</span>{' '}
          <Link to="/my-profile">My profile</Link> <span aria-hidden="true">/</span>{' '}
          <span>Order history</span>
        </nav>

        <header className="nf-orders-head">
          <p className="nf-orders-kicker">Account</p>
          <h1>Order history</h1>
          <p className="nf-orders-sub">{subText}</p>
        </header>

        {/* ── Signed out ── */}
        {!authed && !loading ? (
          <div className="nf-orders-empty">
            <LuClipboardCheck size={42} aria-hidden="true" />
            <h2>{sessionExpired ? 'Your session has ended' : 'Sign in to view orders'}</h2>
            <p>
              {sessionExpired
                ? 'Please sign in again to see your orders.'
                : 'Track past purchases, payment status, and what you ordered.'}
            </p>
            <Link to={`/login?returnUrl=${encodeURIComponent('/order-history')}`} className="nf-orders-cta">
              Sign in
            </Link>
            </div>
        ) : null}

        {/* ── Signed in ── */}
        {authed ? (
          <>
            {!loading && !error && orders.length > 0 ? (
              <div className="nf-orders-filters" role="group" aria-label="Filter orders by status">
                {FILTERS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    aria-pressed={filter === f.key}
                    className={filter === f.key ? 'is-active' : undefined}
                    onClick={() => changeFilter(f.key)}
                  >
                    {f.label}
                    <span className="nf-orders-count">{counts[f.key]}</span>
                  </button>
                ))}
              </div>
            ) : null}

            {loading ? (
              <div role="status" aria-busy="true">
                <span className="nf-orders-sr">Loading your orders</span>
                <div className="nf-orders-list" aria-hidden="true">
                  {Array.from({ length: 3 }, (_, i) => (
                    <div key={i} className="nf-orders-skel" />
                  ))}
                </div>
                  </div>
                ) : error ? (
              <div className="nf-orders-empty" role="alert">
                <LuPackage size={42} aria-hidden="true" />
                <h2>Orders could not be loaded</h2>
                <p>{error}</p>
                <button type="button" className="nf-orders-cta" onClick={load}>Try again</button>
              </div>
            ) : orders.length === 0 ? (
              <div className="nf-orders-empty">
                <LuPackage size={42} aria-hidden="true" />
                <h2>No orders yet</h2>
                <p>When you place an order from the cart, it will show up here.</p>
                <Link to={SHOP_HREF} className="nf-orders-cta">Continue shopping</Link>
                  </div>
                ) : filtered.length === 0 ? (
              <div className="nf-orders-empty">
                <LuPackage size={42} aria-hidden="true" />
                <h2>No matching orders</h2>
                <p>You have no orders with this status.</p>
                <button type="button" className="nf-orders-cta" onClick={() => changeFilter('all')}>Show all orders</button>
                  </div>
                ) : (
              <>
                <ul className="nf-orders-list">
                  {shown.map((order) => {
                    const first = order.products?.[0]
                    const count = order.products?.length ?? 0
                    const extra = Math.max(0, count - 1)
                      return (
                      <li key={order.id} className="nf-orders-card">
                        <div className="nf-orders-card-media">
                          <img src={first?.image || blankPhoto} alt="" loading="lazy" onError={fallbackImg} />
                          {extra > 0 ? <span className="nf-orders-more" aria-hidden="true">+{extra}</span> : null}
                            </div>

                        <div className="nf-orders-card-body">
                          <div className="nf-orders-card-top">
                            <p className="nf-orders-id">Order #{order.id}</p>
                            <div className="nf-orders-chips">
                              <StatusChip status={order.status} />
                              <PayChip status={order.paymentStatus} />
                            </div>
                          </div>

                          <h2>
                            {first?.productName || 'Native Flavours order'}
                            {extra > 0 ? <span> and {extra} more</span> : null}
                          </h2>

                          <p className="nf-orders-meta">
                            {formatDate(order.createdAt)}
                            {count > 0 ? ` · ${count} ${count === 1 ? 'item' : 'items'}` : ''}
                            {' · '}
                            <strong>{fmtINR(order.total)}</strong>
                          </p>

                          <button
                            type="button"
                            className="nf-orders-view"
                            onClick={(e) => openDetails(order, e.currentTarget)}
                            aria-label={`View details of order ${order.id}`}
                          >
                            <LuEye size={16} aria-hidden="true" />
                            View details
                                </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>

                {filtered.length > shown.length ? (
                  <div className="nf-orders-more-wrap">
                    <button type="button" className="nf-orders-cta nf-orders-cta--outline" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                      Show more orders ({filtered.length - shown.length} left)
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </>
        ) : null}

        <style>{`
          .nf-orders-page { background: #F6F3EE; min-height: 100vh; }
          .nf-orders, .nf-orders * , .nf-orders-modal, .nf-orders-modal * { box-sizing: border-box; }
          .nf-orders {
            width: min(960px, calc(100% - 32px)); margin: 0 auto; padding: 40px 0 88px;
            font-family: 'Poppins', system-ui, sans-serif; min-height: 60vh;
          }
          .nf-orders-sr {
            position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
            overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
          }
          .nf-orders a:focus-visible, .nf-orders button:focus-visible,
          .nf-orders-modal a:focus-visible, .nf-orders-modal button:focus-visible {
            outline: 3px solid #C7922E; outline-offset: 2px;
          }

          .nf-orders-crumb { font-size: 14px; color: #6E736F; margin-bottom: 20px; }
          .nf-orders-crumb a { color: #2F4A3A; text-underline-offset: 3px; }

          .nf-orders-head { margin-bottom: 28px; }
          .nf-orders-kicker { margin: 0; color: #6E736F; font-size: 13px; font-weight: 500; letter-spacing: 0.18em; text-transform: uppercase; }
          .nf-orders h1 {
            margin: 8px 0 0; color: #2F4A3A; font-weight: 600; line-height: 1.2;
            font-family: 'Playfair Display', Georgia, serif; font-size: clamp(30px, 4vw, 40px);
          }
          .nf-orders-sub { margin: 10px 0 0; color: #4A4F4B; font-size: 16px; }

          /* Filters */
          .nf-orders-filters { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 22px; }
          .nf-orders-filters button {
            display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 16px;
            border: 1.5px solid #CFC9BE; border-radius: 22px; background: #FFFFFF; color: #2F4A3A;
            font: 600 14px 'Poppins', system-ui, sans-serif; cursor: pointer;
            transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease;
          }
          .nf-orders-filters button:hover { border-color: #2F4A3A; }
          .nf-orders-filters button.is-active { background: #2F4A3A; border-color: #2F4A3A; color: #F6F3EE; }
          .nf-orders-count {
            min-width: 22px; padding: 1px 7px; border-radius: 11px; background: rgba(47, 74, 58, 0.1);
            font-size: 12px; font-weight: 700; text-align: center;
          }
          .nf-orders-filters button.is-active .nf-orders-count { background: rgba(246, 243, 238, 0.2); }

          /* List + cards */
          .nf-orders-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 16px; }
          .nf-orders-card {
            display: grid; grid-template-columns: 112px minmax(0, 1fr); gap: 18px; padding: 16px;
            background: #FFFFFF; border: 1px solid #ECE7DE; border-radius: 16px;
            box-shadow: 0 8px 22px rgba(47, 74, 58, 0.06);
          }
          .nf-orders-card-media { position: relative; width: 112px; height: 112px; border-radius: 12px; overflow: hidden; background: #F6F3EE; }
          .nf-orders-card-media img { display: block; width: 100%; height: 100%; object-fit: cover; }
          .nf-orders-more {
            position: absolute; right: 6px; bottom: 6px; padding: 2px 8px; border-radius: 10px;
            background: #2F4A3A; color: #F6F3EE; font-size: 12px; font-weight: 700;
          }
          .nf-orders-card-body { min-width: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 6px; }
          .nf-orders-card-top { width: 100%; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; }
          .nf-orders-id { margin: 0; color: #6E736F; font-size: 13px; font-weight: 600; letter-spacing: 0.04em; }
          .nf-orders-chips { display: flex; flex-wrap: wrap; gap: 6px; }
          .nf-orders-card h2 {
            margin: 0; color: #2F4A3A; font-size: 17px; font-weight: 600; line-height: 1.35;
            display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
          }
          .nf-orders-card h2 span { color: #6E736F; font-weight: 500; }
          .nf-orders-meta { margin: 0; color: #4A4F4B; font-size: 14px; line-height: 1.5; }
          .nf-orders-meta strong { color: #2F4A3A; }
          .nf-orders-view {
            display: inline-flex; align-items: center; gap: 8px; min-height: 44px; margin-top: 6px; padding: 0 18px;
            border: 2px solid #2F4A3A; border-radius: 12px; background: transparent; color: #2F4A3A;
            font: 500 14px 'Poppins', system-ui, sans-serif; cursor: pointer;
            transition: background-color 0.25s ease, color 0.25s ease;
          }
          .nf-orders-view:hover { background: #2F4A3A; color: #F6F3EE; }

          /* Chips */
          .nf-orders-chip {
            display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 99px;
            background: #EFEBE3; color: #4A4F4B; font-size: 12px; font-weight: 600; line-height: 1.4; white-space: nowrap;
          }
          .nf-orders-chip::before { content: ''; width: 7px; height: 7px; border-radius: 50%; background: currentColor; }
          .nf-orders-chip.is-pending { background: #FBF3E3; color: #7A5A12; }
          .nf-orders-chip.is-shipped { background: #E7EDE8; color: #2F4A3A; }
          .nf-orders-chip.is-completed { background: #DDEBDF; color: #1E3328; }
          .nf-orders-chip.is-cancelled { background: #FDECEA; color: #8A1C12; }
          .nf-orders-chip--pay { background: #F6F3EE; border: 1px solid #E4DFD5; }
          .nf-orders-chip.is-pay-paid { color: #1E3328; }
          .nf-orders-chip.is-pay-pending { color: #7A5A12; }
          .nf-orders-chip.is-pay-failed { color: #8A1C12; }

          /* States */
          .nf-orders-empty {
            display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 48px 20px; text-align: center;
            background: #FFFFFF; border: 1px solid #ECE7DE; border-radius: 16px; color: #2F4A3A;
          }
          .nf-orders-empty h2 { margin: 6px 0 0; font-family: 'Playfair Display', Georgia, serif; font-size: 24px; font-weight: 600; }
          .nf-orders-empty p { margin: 0; max-width: 420px; color: #4A4F4B; font-size: 16px; line-height: 1.6; }
          .nf-orders-cta {
            display: inline-flex; align-items: center; justify-content: center; min-height: 48px; margin-top: 10px; padding: 0 26px;
            border: 2px solid #2F4A3A; border-radius: 12px; background: #2F4A3A; color: #F6F3EE;
            font: 500 15px 'Poppins', system-ui, sans-serif; text-decoration: none; cursor: pointer;
            transition: background-color 0.25s ease, color 0.25s ease;
          }
          .nf-orders-cta:hover { background: #3C5D49; border-color: #3C5D49; }
          .nf-orders-cta--outline { background: transparent; color: #2F4A3A; }
          .nf-orders-cta--outline:hover { background: #2F4A3A; color: #F6F3EE; border-color: #2F4A3A; }
          .nf-orders-more-wrap { display: flex; justify-content: center; margin-top: 24px; }

          .nf-orders-skel { height: 144px; border-radius: 16px; background: #E9E5DD; animation: nfOrdersPulse 1.4s ease-in-out infinite; }
          @keyframes nfOrdersPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.55; } }

          /* Modal */
          .nf-orders-modal { position: fixed; inset: 0; z-index: 2000; display: flex; align-items: center; justify-content: center; padding: 16px; font-family: 'Poppins', system-ui, sans-serif; }
          .nf-orders-modal-backdrop { position: absolute; inset: 0; background: rgba(30, 51, 40, 0.55); }
          .nf-orders-modal-card {
            position: relative; display: flex; flex-direction: column; width: min(580px, 100%); max-height: 88vh;
            background: #FFFFFF; border-radius: 16px; box-shadow: 0 24px 60px rgba(30, 51, 40, 0.3); overflow: hidden;
          }
          .nf-orders-modal-head {
            display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 20px 24px 16px;
            border-bottom: 1px solid #F0ECE4;
          }
          .nf-orders-modal-head h2 { margin: 4px 0 0; color: #2F4A3A; font-family: 'Playfair Display', Georgia, serif; font-size: 24px; font-weight: 600; }
          .nf-orders-modal-date { margin: 4px 0 0; color: #6E736F; font-size: 14px; }
          .nf-orders-icon-btn {
            flex-shrink: 0; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center;
            border: 0; border-radius: 50%; background: #F6F3EE; color: #2F4A3A; cursor: pointer;
          }
          .nf-orders-icon-btn:hover { background: #E7EDE8; }
          .nf-orders-modal-body { flex: 1; overflow-y: auto; padding: 8px 24px; overscroll-behavior: contain; }
          .nf-orders-inline-note { margin: 12px 0 0; padding: 10px 12px; border-left: 4px solid #C7922E; border-radius: 6px; background: #FBF3E3; color: #5A4634; font-size: 14px; }
          .nf-orders-empty-line { margin: 20px 0; color: #4A4F4B; }

          .nf-orders-detail-list { list-style: none; margin: 0; padding: 0; }
          .nf-orders-detail-list li { display: flex; align-items: center; gap: 12px; padding: 14px 0; border-bottom: 1px solid #F0ECE4; }
          .nf-orders-detail-list li:last-child { border-bottom: 0; }
          .nf-orders-detail-link { flex: 1; min-width: 0; display: flex; align-items: center; gap: 14px; color: inherit; text-decoration: none; }
          a.nf-orders-detail-link:hover strong { text-decoration: underline; text-underline-offset: 3px; }
          .nf-orders-detail-link img { flex: 0 0 auto; width: 64px; height: 64px; border-radius: 10px; object-fit: cover; background: #F6F3EE; border: 1px solid #ECE7DE; }
          .nf-orders-detail-text { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
          .nf-orders-detail-text strong { color: #2F4A3A; font-size: 15px; font-weight: 600; line-height: 1.35; }
          .nf-orders-detail-text p { margin: 0; color: #6E736F; font-size: 13px; }
          .nf-orders-detail-text span { color: #4A4F4B; font-size: 13px; }
          .nf-orders-detail-list em { flex-shrink: 0; color: #2F4A3A; font-style: normal; font-size: 15px; font-weight: 700; }
          .nf-orders-detail-skel { display: flex; flex-direction: column; gap: 14px; padding: 16px 0; }
          .nf-orders-detail-skel span { display: block; height: 64px; border-radius: 10px; background: #E9E5DD; animation: nfOrdersPulse 1.4s ease-in-out infinite; }

          .nf-orders-modal-foot {
            display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px 16px;
            padding: 16px 24px; border-top: 1px solid #F0ECE4; background: #FAF8F4;
          }
          .nf-orders-total { color: #4A4F4B; font-size: 15px; }
          .nf-orders-total strong { margin-left: 6px; color: #2F4A3A; font-size: 20px; }

          /* Responsive */
          @media (max-width: 560px) {
            .nf-orders { padding: 28px 0 64px; }
            .nf-orders-card { grid-template-columns: 84px minmax(0, 1fr); gap: 14px; padding: 14px; }
            .nf-orders-card-media { width: 84px; height: 84px; }
            .nf-orders-card h2 { font-size: 16px; }
            .nf-orders-view { width: 100%; justify-content: center; }
            .nf-orders-modal { align-items: flex-end; padding: 0; }
            .nf-orders-modal-card { width: 100%; max-height: 92vh; border-radius: 16px 16px 0 0; }
            .nf-orders-modal-head, .nf-orders-modal-foot { padding-left: 18px; padding-right: 18px; }
            .nf-orders-modal-body { padding: 4px 18px; }
          }
          @media (prefers-reduced-motion: reduce) {
            .nf-orders-skel, .nf-orders-detail-skel span { animation: none; }
            .nf-orders-view, .nf-orders-cta, .nf-orders-filters button { transition: none; }
          }
        `}</style>
      </main>

      {modalOrder ? (
        <OrderDetailModal
          order={modalOrder}
          items={modalItems}
          loading={modalLoading}
          note={modalNote}
          onClose={closeModal}
        />
      ) : null}

      <FooterOne />
      <ScrollToTop />
    </div>
  )
}