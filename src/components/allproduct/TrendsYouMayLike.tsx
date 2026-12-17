'use client'

import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { API_BASE_URL } from '@/lib/env'
import { Link } from '@/lib/router'
import { CLAY_FOREST, namedCategoryTone } from '@/lib/brand'
import { getWishlist, toggleWishlist } from '@/api/wishlist.api'

type Row = Record<string, unknown>

function textFrom(row: Row, keys: string[]) {
  for (const key of keys) {
    const value = row[key]
    if (value != null && String(value).trim() !== '') return String(value).trim()
  }
  return ''
}

function mediaUrl(raw: string) {
  const value = raw.trim()
  if (!value) return ''
  if (/^https?:\/\//i.test(value)) return value
  return `${API_BASE_URL}${value.startsWith('/') ? value : `/${value}`}`
}

function isActive(row: Row) {
  const status = row.status ?? row.is_active ?? row.active
  return status !== 0 && status !== false && status !== '0' && status !== 'inactive'
}

function asRows(json: unknown): Row[] {
  if (Array.isArray(json)) return json as Row[]
  const data = (json as { data?: unknown } | null)?.data
  return Array.isArray(data) ? (data as Row[]) : []
}

// ─── Carousel settings ──────────────────────────────────────────────────────
const MAX_ITEMS = 20
const REEL_STEP_MS = 2000
const TOUCH_RESUME_MS = 3500

type TrendProduct = {
  id: string
  name: string
  category: string
  images: string[]
  price: string
  compareAt: string
  off: string
}

function toNumber(value: unknown) {
  const n = parseFloat(String(value ?? '').replace(/[^0-9.]/g, ''))
  return Number.isFinite(n) ? n : 0
}

function rupee(amount: number) {
  if (!Number.isFinite(amount) || amount <= 0) return ''
  return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
}

function categoryName(row: Row) {
  const category = row.category
  if (category && typeof category === 'object') return textFrom(category as Row, ['name', 'title'])
  return textFrom(row, ['category', 'category_name'])
}

function galleryFrom(row: Row) {
  const list: string[] = []
  const push = (raw: unknown) => {
    const url = mediaUrl(typeof raw === 'string' ? raw : String(raw ?? ''))
    if (url && !list.includes(url)) list.push(url)
  }
  if (Array.isArray(row.images)) row.images.forEach(push)
  push(textFrom(row, ['image', 'image_url', 'product_image']))
  return list
}

function trendFrom(row: Row, fallbackCategory = ''): TrendProduct | null {
  const id = String(row.product_id ?? row.id ?? '')
  const name = textFrom(row, ['name', 'title'])
  if (!id || !name) return null

  const price = toNumber(textFrom(row, ['price', 'sale_price', 'product_price']))
  const mrp = toNumber(textFrom(row, ['original_price', 'mrp']))
  const percent = mrp > price && price > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0

  return {
    id,
    name,
    category: categoryName(row) || fallbackCategory,
    images: galleryFrom(row),
    price: rupee(price),
    compareAt: percent > 0 ? rupee(mrp) : '',
    off: percent > 0 ? `${percent}% off` : '',
  }
}

function prefer(current: string, next: string) {
  return current || next
}

// 2 requests (pehle N+1 the): saare products + category-wise products
async function loadTrendProducts(): Promise<TrendProduct[]> {
  const headers = { Accept: 'application/json' }
  const [productsRes, groupedRes] = await Promise.allSettled([
    fetch(`${API_BASE_URL}/api/products`, { headers }),
    fetch(`${API_BASE_URL}/api/category-products`, { headers }),
  ])

  const read = async (result: PromiseSettledResult<Response>) => {
    if (result.status !== 'fulfilled' || !result.value.ok) return null
    try {
      return await result.value.json()
    } catch {
      return null
    }
  }
  const [productJson, groupedJson] = await Promise.all([read(productsRes), read(groupedRes)])
  if (!productJson && !groupedJson) throw new Error('Products could not be loaded')

  const merged = new Map<string, TrendProduct>()
  const add = (row: Row, fallbackCategory = '') => {
    if (!isActive(row)) return
    const item = trendFrom(row, fallbackCategory)
    if (!item) return
    const prev = merged.get(item.id)
    if (!prev) {
      merged.set(item.id, item)
      return
    }
    merged.set(item.id, {
      id: item.id,
      name: prefer(prev.name, item.name),
      category: prefer(prev.category, item.category),
      images: [...new Set([...prev.images, ...item.images])],
      price: prefer(prev.price, item.price),
      compareAt: prefer(prev.compareAt, item.compareAt),
      off: prefer(prev.off, item.off),
    })
  }

  for (const row of asRows(productJson)) add(row)
  for (const group of asRows(groupedJson)) {
    const groupName = textFrom(group, ['category_name', 'name', 'title'])
    const list = Array.isArray(group.product) ? group.product : Array.isArray(group.products) ? group.products : []
    for (const item of list) add((item ?? {}) as Row, groupName)
  }

  return [...merged.values()].slice(0, MAX_ITEMS)
}

function ReelFrames({ images, alt }: { images: string[]; alt: string }) {
  const frames = images.filter(Boolean).slice(0, 4)
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const frameRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const node = frameRef.current
    if (!node || frames.length < 2) return
    const watcher = new IntersectionObserver(
      ([entry]) => setPlaying(entry.isIntersecting),
      { rootMargin: '120px' },
    )
    watcher.observe(node)
    return () => watcher.disconnect()
  }, [frames.length])

  useEffect(() => {
    if (!playing || frames.length < 2) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % frames.length)
    }, REEL_STEP_MS)
    return () => window.clearInterval(timer)
  }, [playing, frames.length])

  if (frames.length === 0) return <div className="nf-tr-empty" />

  return (
    <div className="nf-tr-frames" ref={frameRef}>
      {frames.map((src, frameIndex) => (
        <img
          key={src}
          src={src}
          alt={frameIndex === index ? alt : ''}
          className={frameIndex === index ? 'is-on' : ''}
          loading={frameIndex === 0 ? 'eager' : 'lazy'}
          decoding="async"
        />
      ))}
    </div>
  )
}

// ─── One reel ───────────────────────────────────────────────────────────────
function TrendCard({
  product,
  wished,
  onToggle,
}: {
  product: TrendProduct
  wished: boolean
  onToggle: (id: number) => void
}) {
  const id = Number(product.id)
  const href = `/product-details/${product.id}`
  const accent = namedCategoryTone(product.category)?.solid ?? CLAY_FOREST

  const onWish = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (Number.isFinite(id)) onToggle(id)
  }

  return (
    <article className="nf-tr-card" style={{ ['--accent' as string]: accent } as CSSProperties}>
      <div className="nf-tr-photo">
        <button
          type="button"
          className="nf-tr-wish"
          aria-label={`${wished ? 'Remove' : 'Add'} ${product.name} ${wished ? 'from' : 'to'} wishlist`}
          aria-pressed={wished}
          onClick={onWish}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M12 20.5s-6.7-4.2-9.2-8.2C1.2 9.8 2.2 6.4 5.4 5.4c1.8-.6 3.6.1 4.7 1.5L12 8.6l1.9-1.7c1.1-1.4 2.9-2.1 4.7-1.5 3.2 1 4.2 4.4 2.6 6.9-2.5 4-9.2 8.2-9.2 8.2z"
              fill={wished ? '#C7922E' : 'none'}
              stroke={wished ? '#C7922E' : '#F6F3EE'}
              strokeWidth="1.75"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <Link to={href} className="nf-tr-photo-link" aria-label={product.name}>
          <ReelFrames images={product.images} alt={product.name} />
          <span className="nf-tr-shade">
            {product.category ? <span className="nf-tr-cat">{product.category}</span> : null}
            <span className="nf-tr-name">{product.name}</span>
            {product.price ? (
              <span className="nf-tr-price">
                {product.price}
                {product.compareAt ? <span className="nf-tr-mrp">{product.compareAt}</span> : null}
                {product.off ? <span className="nf-tr-off">{product.off}</span> : null}
              </span>
            ) : null}
          </span>
        </Link>
      </div>
    </article>
  )
}

function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}

// ─── Section ────────────────────────────────────────────────────────────────
export default function TrendsYouMayLike() {
  const [products, setProducts] = useState<TrendProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)
  const [bar, setBar] = useState({ size: 100, pos: 0 })
  const [wished, setWished] = useState<Set<number>>(new Set())
  const rowRef = useRef<HTMLDivElement>(null)
  const requestId = useRef(0)

  // ── Data ──
  const load = useCallback(async () => {
    const id = ++requestId.current
    setLoading(true)
    setError(false)
    try {
      const data = await loadTrendProducts()
      if (id === requestId.current) setProducts(data)
    } catch (err) {
      console.warn('[TrendsYouMayLike] Products could not be loaded:', err)
      if (id === requestId.current) setError(true)
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    return () => {
      requestId.current += 1
    }
  }, [load])

  // ── Wishlist: ek baar load, sab cards ke liye ──
  const refreshWishlist = useCallback(async () => {
    try {
      const list = await getWishlist()
      setWished(new Set((list?.productIds ?? []).map(Number)))
    } catch {
      /* guest user ya API error: hearts khaali rahenge */
    }
  }, [])

  useEffect(() => {
    refreshWishlist()
    window.addEventListener('wishlist:changed', refreshWishlist)
    return () => window.removeEventListener('wishlist:changed', refreshWishlist)
  }, [refreshWishlist])

  const onToggle = useCallback(async (id: number) => {
    setWished((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
    try {
      const result = await toggleWishlist(id)
      if (result && Array.isArray(result.productIds)) setWished(new Set(result.productIds.map(Number)))
    } catch {
      refreshWishlist() // fail hone par asli state wapas
    }
  }, [refreshWishlist])

  // ── Scroll state (arrows + progress bar) ──
  const syncEnds = useCallback(() => {
    const row = rowRef.current
    if (!row) return
    const max = row.scrollWidth - row.clientWidth
    setCanPrev(row.scrollLeft > 4)
    setCanNext(row.scrollLeft < max - 4)
    if (max > 0) {
      const size = (row.clientWidth / row.scrollWidth) * 100
      setBar({ size, pos: (row.scrollLeft / max) * (100 - size) })
    } else {
      setBar({ size: 100, pos: 0 })
    }
  }, [])

  useEffect(() => {
    syncEnds()
    const row = rowRef.current
    if (!row) return
    row.addEventListener('scroll', syncEnds, { passive: true })
    window.addEventListener('resize', syncEnds)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncEnds) : null
    ro?.observe(row)
    return () => {
      row.removeEventListener('scroll', syncEnds)
      window.removeEventListener('resize', syncEnds)
      ro?.disconnect()
    }
  }, [products, loading, error, syncEnds])

  // One reel every 2 seconds. Pauses while the row is hovered, focused or touched.
  useEffect(() => {
    if (loading || error || products.length < 2) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) return

    const row = rowRef.current
    const section = row?.closest('.nf-tr')
    if (!row || !section) return

    let paused = false
    let touchTimer = 0
    const stepOnce = () => {
      if (paused || document.hidden) return
      const card = row.querySelector<HTMLElement>('.nf-tr-card')
      if (!card) return
      const gap = parseFloat(getComputedStyle(row).columnGap) || 16
      const step = card.getBoundingClientRect().width + gap
      const max = row.scrollWidth - row.clientWidth
      if (max <= 4) return
      if (row.scrollLeft >= max - 4) row.scrollTo({ left: 0, behavior: 'auto' })
      else row.scrollBy({ left: step, behavior: 'smooth' })
    }

    const hold = () => { paused = true }
    const release = (event: Event) => {
      const next = event instanceof FocusEvent ? event.relatedTarget : null
      if (next instanceof Node && section.contains(next)) return
      paused = false
    }
    const onHide = () => { paused = document.hidden }

    // Touch: stop auto-advance while the finger is down, resume a few seconds after
    const onTouchStart = () => {
      paused = true
      window.clearTimeout(touchTimer)
    }
    const onTouchEnd = () => {
      window.clearTimeout(touchTimer)
      touchTimer = window.setTimeout(() => { paused = false }, TOUCH_RESUME_MS)
    }

    section.addEventListener('mouseenter', hold)
    section.addEventListener('mouseleave', release)
    section.addEventListener('focusin', hold)
    section.addEventListener('focusout', release)
    section.addEventListener('touchstart', onTouchStart, { passive: true })
    section.addEventListener('touchend', onTouchEnd, { passive: true })
    section.addEventListener('touchcancel', onTouchEnd, { passive: true })
    document.addEventListener('visibilitychange', onHide)
    const timer = window.setInterval(stepOnce, REEL_STEP_MS)
    return () => {
      window.clearInterval(timer)
      window.clearTimeout(touchTimer)
      section.removeEventListener('mouseenter', hold)
      section.removeEventListener('mouseleave', release)
      section.removeEventListener('focusin', hold)
      section.removeEventListener('focusout', release)
      section.removeEventListener('touchstart', onTouchStart)
      section.removeEventListener('touchend', onTouchEnd)
      section.removeEventListener('touchcancel', onTouchEnd)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [products, loading, error])

  // Ek "page" = jitne cards dikh rahe hain unme se 1 kam
  const move = (direction: -1 | 1) => {
    const row = rowRef.current
    const card = row?.querySelector<HTMLElement>('.nf-tr-card')
    if (!row || !card) return
    const cardWidth = card.getBoundingClientRect().width
    const gap = parseFloat(getComputedStyle(row).columnGap) || 16
    const visible = Math.max(1, Math.floor((row.clientWidth + gap) / (cardWidth + gap)))
    const step = (cardWidth + gap) * Math.max(1, visible - 1)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    row.scrollBy({ left: direction * step, behavior: reduce ? 'auto' : 'smooth' })
  }

  return (
    <section className="nf-tr" aria-labelledby="nf-tr-title">
      <div className="nf-tr-wrap">
        <header className="nf-tr-head">
          <p className="nf-tr-label">OUR PRODUCTS</p>
          <h2 id="nf-tr-title">Trends you may like</h2>
          <p className="nf-tr-sub">Short reels from foods in the shop.</p>
        </header>

        {loading ? (
          <div role="status" aria-busy="true">
            <span className="nf-tr-sr">Loading products</span>
            <div className="nf-tr-row" aria-hidden="true">
              {Array.from({ length: 6 }, (_, i) => (
                <div className="nf-tr-card nf-tr-skel" key={i}>
                  <div className="nf-tr-skel-photo" />
                  <div className="nf-tr-skel-line" style={{ width: '45%' }} />
                  <div className="nf-tr-skel-line" style={{ width: '85%' }} />
                  <div className="nf-tr-skel-line" style={{ width: '35%' }} />
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {!loading && error ? (
          <div className="nf-tr-state" role="alert">
            <p>Products could not be loaded</p>
            <button type="button" className="nf-tr-retry" onClick={load}>Try again</button>
          </div>
        ) : null}

        {!loading && !error && products.length === 0 ? (
          <div className="nf-tr-state">
            <p>New products will be added here soon.</p>
          </div>
        ) : null}

        {!loading && !error && products.length > 0 ? (
          <>
            <div className={`nf-tr-scroller${canPrev ? ' has-prev' : ''}${canNext ? ' has-next' : ''}`}>
              <button
                type="button"
                className="nf-tr-nav nf-tr-nav-prev"
                aria-label="Previous products"
                disabled={!canPrev}
                onClick={() => move(-1)}
              >
                <Chevron dir="left" />
              </button>

              <div
                className="nf-tr-row"
                ref={rowRef}
                role="group"
                aria-roledescription="carousel"
                aria-label="Product reels"
              >
                {products.map((product) => (
                  <TrendCard
                    key={product.id}
                    product={product}
                    wished={wished.has(Number(product.id))}
                    onToggle={onToggle}
                  />
                ))}
              </div>

              <button
                type="button"
                className="nf-tr-nav nf-tr-nav-next"
                aria-label="Next products"
                disabled={!canNext}
                onClick={() => move(1)}
              >
                <Chevron dir="right" />
              </button>
            </div>

            {bar.size < 99 ? (
              <div className="nf-tr-progress" aria-hidden="true">
                <span style={{ width: `${bar.size}%`, left: `${bar.pos}%` }} />
              </div>
            ) : null}

            <p className="nf-tr-all-wrap">
              <Link to="/products" className="nf-tr-all">View all products →</Link>
            </p>
          </>
        ) : null}
      </div>

      <style>{`
        .nf-tr, .nf-tr * { box-sizing: border-box; }
        .nf-tr {
          /* Wide screens show 7 reels, every other desktop shows 6. */
          --per: 6;
          --gap: 16px;
          --nf-tr-fit: cover;

          background: #F6F3EE;
          padding: 80px 0;
          font-family: var(--font-sans);
        }
        @media (min-width: 1440px) { .nf-tr { --per: 7; } }
        @media (max-width: 1023px) { .nf-tr { --per: 4.2; } }
        /* Large phones / small tablets: about 3 reels + a peek of the next */
        @media (max-width: 767px)  { .nf-tr { --per: 3.2; --gap: 12px; } }
        /* Phones: about 2 reels + a peek, so cards stay reel-sized (not full screen) */
        @media (max-width: 559px)  { .nf-tr { --per: 2.2; --gap: 10px; } }
        /* Very small phones */
        @media (max-width: 359px)  { .nf-tr { --per: 1.9; } }

        .nf-tr-wrap { width: min(1720px, calc(100% - 48px)); margin: 0 auto; }
        .nf-tr-sr {
          position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
          overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
        }

        /* Heading */
        .nf-tr-head { text-align: center; max-width: 640px; margin: 0 auto 48px; }
        .nf-tr-label { margin: 0; color: #6E736F; font-size: 13px; font-weight: 500; letter-spacing: 0.18em; }
        .nf-tr h2 {
          margin: 12px 0 0; color: #2F4A3A; font-weight: 600; line-height: 1.25;
          font-family: var(--font-serif); font-size: clamp(32px, 4vw, 40px);
        }
        .nf-tr-sub { margin: 12px 0 0; color: #4A4F4B; font-size: 16px; line-height: 1.7; }

        /* Scroller */
        .nf-tr-scroller { position: relative; }
        .nf-tr-scroller::before, .nf-tr-scroller::after {
          content: ''; position: absolute; top: 0; bottom: 8px; width: 48px; z-index: 2;
          pointer-events: none; opacity: 0; transition: opacity 0.25s ease;
        }
        .nf-tr-scroller::before { left: 0; background: linear-gradient(to right, #F6F3EE, rgba(246, 243, 238, 0)); }
        .nf-tr-scroller::after { right: 0; background: linear-gradient(to left, #F6F3EE, rgba(246, 243, 238, 0)); }
        .nf-tr-scroller.has-prev::before, .nf-tr-scroller.has-next::after { opacity: 1; }

        .nf-tr-row {
          display: flex; gap: var(--gap); align-items: stretch;
          overflow-x: auto; overscroll-behavior-x: contain;
          scroll-snap-type: x proximity; scroll-behavior: smooth; scrollbar-width: none;
          -webkit-overflow-scrolling: touch; padding: 4px 2px 10px;
        }
        .nf-tr-row::-webkit-scrollbar { display: none; }

        .nf-tr-nav {
          position: absolute; top: 50%; z-index: 3; width: 46px; height: 46px; padding: 0;
          transform: translateY(-50%);
          display: flex; align-items: center; justify-content: center;
          border: 0; border-radius: 50%; background: #2F4A3A; color: #F6F3EE; cursor: pointer;
          box-shadow: 0 8px 18px rgba(47, 74, 58, 0.22);
          transition: background-color 0.25s ease, opacity 0.25s ease;
        }
        .nf-tr-nav-prev { left: -10px; }
        .nf-tr-nav-next { right: -10px; }
        .nf-tr-nav:hover:not(:disabled) { background: #3C5D49; }
        .nf-tr-nav:disabled { opacity: 0; pointer-events: none; }
        .nf-tr-nav:focus-visible { outline: 3px solid #C7922E; outline-offset: 3px; }

        /* Card */
        .nf-tr-card {
          position: relative; display: flex; flex-direction: column;
          flex: 0 0 calc((100% - (var(--per) - 1) * var(--gap)) / var(--per));
          min-width: 150px; scroll-snap-align: start;
          border: 1px solid rgba(47, 74, 58, 0.14); border-radius: 12px; background: #FFFFFF;
          box-shadow: 0 6px 18px rgba(47, 74, 58, 0.06); overflow: hidden;
          transition: transform 0.3s ease, box-shadow 0.3s ease, border-color 0.3s ease;
        }
        @media (hover: hover) {
          .nf-tr-card:hover {
            transform: translateY(-4px); border-color: var(--accent, #2F4A3A);
            box-shadow: 0 16px 32px rgba(47, 74, 58, 0.12);
          }
        }

        .nf-tr-photo { position: relative; aspect-ratio: 9 / 16; overflow: hidden; background: #2F4A3A; }
        .nf-tr-photo-link { position: absolute; inset: 0; display: block; color: inherit; text-decoration: none; }
        .nf-tr-frames, .nf-tr-empty { position: absolute; inset: 0; }
        .nf-tr-frames img {
          position: absolute; inset: 0; display: block; width: 100%; height: 100%;
          object-fit: var(--nf-tr-fit); object-position: center; opacity: 0;
          transition: opacity 0.45s ease;
        }
        .nf-tr-frames img.is-on { opacity: 1; }

        .nf-tr-wish {
          position: absolute; top: 10px; right: 10px; z-index: 3; width: 40px; height: 40px; padding: 0;
          display: flex; align-items: center; justify-content: center;
          border: 0; border-radius: 50%; background: rgba(47, 74, 58, 0.55); cursor: pointer;
          box-shadow: 0 2px 8px rgba(47, 74, 58, 0.18);
        }
        .nf-tr-wish:focus-visible, .nf-tr-photo-link:focus-visible { outline: 3px solid #C7922E; outline-offset: 3px; }

        .nf-tr-shade {
          position: absolute; left: 0; right: 0; bottom: 0; z-index: 1;
          display: flex; flex-direction: column; gap: 6px;
          padding: 56px 14px 16px;
          background: linear-gradient(to top, rgba(47, 74, 58, 0.92), rgba(47, 74, 58, 0));
          pointer-events: none;
        }
        .nf-tr-cat {
          display: inline-flex; align-items: center; gap: 6px; align-self: flex-start;
          color: #F6F3EE; font-size: 11px; font-weight: 600; letter-spacing: 0.04em;
          line-height: 1.4; text-transform: uppercase;
        }
        .nf-tr-cat::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: var(--accent, #C7922E); flex-shrink: 0; }
        .nf-tr-name {
          display: -webkit-box; overflow: hidden; color: #F6F3EE;
          font-size: 15px; font-weight: 600; line-height: 1.3;
          -webkit-box-orient: vertical; -webkit-line-clamp: 2;
        }
        .nf-tr-price {
          display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px;
          color: #F6F3EE; font-size: 16px; font-weight: 700;
        }
        .nf-tr-mrp { color: rgba(246, 243, 238, 0.72); font-size: 12px; font-weight: 500; text-decoration: line-through; }
        .nf-tr-off { color: #C7922E; font-size: 12px; font-weight: 600; }

        /* Progress bar */
        .nf-tr-progress {
          position: relative; width: min(240px, 60%); height: 4px; margin: 14px auto 0;
          border-radius: 4px; background: rgba(47, 74, 58, 0.14); overflow: hidden;
        }
        .nf-tr-progress span {
          position: absolute; top: 0; bottom: 0; border-radius: 4px; background: #2F4A3A;
          transition: left 0.12s linear;
        }

        .nf-tr-all-wrap { margin: 24px 0 0; text-align: center; }
        .nf-tr-all {
          display: inline-flex; align-items: center; min-height: 44px; padding: 0 6px;
          color: #2F4A3A; font-size: 16px; font-weight: 500; text-decoration: none;
        }
        .nf-tr-all:hover { text-decoration: underline; text-underline-offset: 4px; }
        .nf-tr-all:focus-visible { outline: 3px solid #C7922E; outline-offset: 3px; border-radius: 8px; }

        /* States */
        .nf-tr-state {
          min-height: 180px; display: flex; flex-direction: column; align-items: center; justify-content: center;
          gap: 16px; text-align: center; color: #4A4F4B; font-size: 16px;
        }
        .nf-tr-state p { margin: 0; }
        .nf-tr-retry {
          min-height: 44px; padding: 0 22px; border: 0; border-radius: 12px; background: #2F4A3A;
          color: #F6F3EE; font: 500 16px var(--font-sans); cursor: pointer;
          transition: background-color 0.25s ease;
        }
        .nf-tr-retry:hover { background: #3C5D49; }
        .nf-tr-retry:focus-visible { outline: 3px solid #C7922E; outline-offset: 3px; }

        .nf-tr-skel { padding-bottom: 16px; gap: 10px; box-shadow: none; }
        .nf-tr-skel-photo { aspect-ratio: 9 / 16; background: #E9E5DD; animation: nfTrPulse 1.4s ease-in-out infinite; }
        .nf-tr-skel-line { height: 14px; margin: 0 14px; border-radius: 6px; background: #E9E5DD; animation: nfTrPulse 1.4s ease-in-out infinite; }
        @keyframes nfTrPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.55; } }

        /* ───────── Mobile (<= 767px): arrows hidden, swipe + snap ───────── */
        @media (max-width: 767px) {
          .nf-tr { padding: 48px 0; }
          .nf-tr-wrap { width: min(1720px, calc(100% - 32px)); }
          .nf-tr-head { margin-bottom: 28px; }
          .nf-tr-label { font-size: 12px; letter-spacing: 0.16em; }
          .nf-tr-sub { font-size: 15px; line-height: 1.6; }
          .nf-tr-nav { display: none; }

          /* One clean card per swipe instead of free-floating scroll */
          .nf-tr-row {
            scroll-snap-type: x mandatory;
            scroll-padding-inline: 2px;
            touch-action: pan-x pan-y;
          }
          .nf-tr-card { scroll-snap-stop: normal; }
          .nf-tr-scroller::before, .nf-tr-scroller::after { width: 20px; }

          .nf-tr-shade { padding: 48px 12px 14px; }
          .nf-tr-name { font-size: 14px; }
          .nf-tr-price { font-size: 15px; }
          .nf-tr-progress { margin-top: 12px; }
          .nf-tr-all-wrap { margin-top: 16px; }
        }

        /* ───────── Phones (<= 559px): compact reel cards ───────── */
        @media (max-width: 559px) {
          .nf-tr-card { min-width: 132px; border-radius: 10px; }
          .nf-tr-wish { top: 8px; right: 8px; width: 36px; height: 36px; }
          .nf-tr-wish svg { width: 16px; height: 16px; }
          .nf-tr-shade { gap: 4px; padding: 40px 10px 12px; }
          .nf-tr-cat { font-size: 10px; gap: 5px; }
          .nf-tr-cat::before { width: 6px; height: 6px; }
          .nf-tr-name { font-size: 13px; line-height: 1.25; }
          .nf-tr-price { font-size: 14px; gap: 2px 6px; }
          .nf-tr-mrp, .nf-tr-off { font-size: 11px; }
          .nf-tr-skel-line { margin: 0 10px; height: 12px; }
        }

        @media (prefers-reduced-motion: reduce) {
          .nf-tr-card, .nf-tr-nav, .nf-tr-retry, .nf-tr-frames img { transition: none; }
          .nf-tr-row { scroll-behavior: auto; }
          .nf-tr-skel-photo, .nf-tr-skel-line { animation: none; }
          .nf-tr-progress span { transition: none; }
        }
      `}</style>
    </section>
  )
}