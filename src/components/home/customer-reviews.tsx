'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from '@/lib/router'

type CustomerReview = {
  id: string
  productId: string
  productName: string
  name: string
  rating: number
  text: string
}

const REVIEWS: CustomerReview[] = [
  {
    id: '1',
    productId: '33',
    productName: 'Besan Flour',
    name: 'Meera Joshi',
    rating: 5,
    text: 'The besan is fine and smells fresh. Pakoras came out crisp, and the pack reached us well sealed.',
  },
  {
    id: '2',
    productId: '32',
    productName: 'Lemon Pickle',
    name: 'Arjun Patil',
    rating: 5,
    text: 'Sharp, sunny lemon pickle. A little goes a long way with dal and roti. This is the jar we finish first.',
  },
  {
    id: '3',
    productId: '27',
    productName: 'Jowar Atta',
    name: 'Kavita Shah',
    rating: 4,
    text: 'Bhakri made with this jowar atta stays soft the same day. The grain taste is clean, not dusty.',
  },
  {
    id: '4',
    productId: '30',
    productName: 'Green Chilli Pickle',
    name: 'Rahul Deshmukh',
    rating: 5,
    text: 'Hot in a steady way, not harsh. We keep it for khichdi. The oil on top looked clear when we opened it.',
  },
  {
    id: '5',
    productId: '20',
    productName: 'Amla Gulkand',
    name: 'Sneha Kulkarni',
    rating: 5,
    text: 'Amla gulkand is tart and floral together. A spoon after lunch is enough. The jar was packed tightly.',
  },
  {
    id: '6',
    productId: '29',
    productName: 'Raw Mango Pickle',
    name: 'Imran Qureshi',
    rating: 4,
    text: 'The raw mango pieces are firm and sour. It tastes like a home pickle, and the spice is balanced.',
  },
]

function initials(name: string) {
  const parts = name.split(' ').filter(Boolean)
  return (parts[0]?.[0] ?? 'C').toUpperCase() + (parts[1]?.[0] ?? '').toUpperCase()
}

function Stars({ value }: { value: number }) {
  return (
    <span className="nf-rv-stars" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <svg key={star} width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M12 3.2l2.4 5.1 5.6.7-4.1 3.8 1.1 5.5L12 15.8 6.9 18.3l1.1-5.5L4 9l5.6-.7L12 3.2z"
            fill={value >= star ? '#C7922E' : 'none'}
            stroke="#C7922E"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      ))}
    </span>
  )
}

function Chevron({ dir }: { dir: 'left' | 'right' }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={dir === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}

function ReviewCard({ review }: { review: CustomerReview }) {
  return (
    <article className="nf-rv-card">
      {review.rating ? <Stars value={review.rating} /> : <span className="nf-rv-stars" />}
      <div className="nf-rv-who">
        <span className="nf-rv-avatar" aria-hidden="true">{initials(review.name)}</span>
        <div>
          <p className="nf-rv-name">{review.name}</p>
          {review.productId && review.productName ? (
            <Link to={`/product-details/${review.productId}`} className="nf-rv-role">{review.productName}</Link>
          ) : null}
        </div>
      </div>
      <div className="nf-rv-quote">
        <p>{review.text}</p>
      </div>
    </article>
  )
}

export default function CustomerReviews() {
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)
  const rowRef = useRef<HTMLDivElement>(null)

  const syncEnds = useCallback(() => {
    const row = rowRef.current
    if (!row) return
    const max = row.scrollWidth - row.clientWidth
    setCanPrev(row.scrollLeft > 4)
    setCanNext(row.scrollLeft < max - 4)
  }, [])

  useEffect(() => {
    syncEnds()
    const row = rowRef.current
    if (!row) return
    row.addEventListener('scroll', syncEnds, { passive: true })
    window.addEventListener('resize', syncEnds)
    return () => {
      row.removeEventListener('scroll', syncEnds)
      window.removeEventListener('resize', syncEnds)
    }
  }, [syncEnds])

  const move = (direction: -1 | 1) => {
    const row = rowRef.current
    const card = row?.querySelector<HTMLElement>('.nf-rv-card')
    if (!row || !card) return
    const styles = getComputedStyle(row)
    const gap = parseFloat(styles.columnGap || styles.gap) || 22
    const step = (card.offsetWidth || card.getBoundingClientRect().width) + gap
    const next = Math.max(0, Math.min(row.scrollWidth - row.clientWidth, row.scrollLeft + direction * step))
    row.scrollTo({ left: next, behavior: 'auto' })
  }

  return (
    <section className="nf-rv" aria-labelledby="nf-reviews-title">
      <div className="nf-rv-wrap">
        <header className="nf-block-copy nf-rv-head">
          <p className="nf-rv-label">FROM OUR CUSTOMERS</p>
          <h2 id="nf-reviews-title">Customer reviews</h2>
        </header>

        <div className={`nf-rv-scroller nf-block-photo${canPrev ? ' has-prev' : ''}${canNext ? ' has-next' : ''}`}>
          <div className="nf-rv-row" ref={rowRef} role="group" aria-roledescription="carousel" aria-label="Customer reviews" tabIndex={0}>
            {REVIEWS.map((review) => <ReviewCard key={review.id} review={review} />)}
          </div>
        </div>
        <nav className="nf-rv-controls" aria-label="Review carousel controls">
          <button type="button" className="nf-rv-nav" aria-label="Previous reviews" disabled={!canPrev} onClick={() => move(-1)}>
            <Chevron dir="left" />
          </button>
          <span className="nf-rv-hint">Explore more reviews</span>
          <button type="button" className="nf-rv-nav" aria-label="Next reviews" disabled={!canNext} onClick={() => move(1)}>
            <Chevron dir="right" />
          </button>
        </nav>
      </div>
      <style>{`
        .nf-rv, .nf-rv * { box-sizing: border-box; }
        .nf-rv {
          position: relative;
          background:
            radial-gradient(420px 180px at 6% 18%, rgba(199, 146, 46, 0.16), transparent 70%),
            radial-gradient(380px 200px at 96% 88%, rgba(47, 74, 58, 0.08), transparent 72%),
            #F6F3EE;
          padding: 72px 0 84px;
          font-family: var(--font-sans);
          color: #4A4F4B;
        }
        .nf-rv-wrap { width: min(1120px, calc(100% - 112px)); margin: 0 auto; }
        .nf-rv-head { text-align: center; margin: 0 auto 36px; }
        .nf-rv-label { margin: 0; color: #6E736F; font-size: 12px; font-weight: 600; letter-spacing: 0.18em; }
        .nf-rv h2 {
          margin: 10px 0 0; color: #2F4A3A; font-weight: 600; line-height: 1.2;
          font-family: var(--font-serif);
          font-size: clamp(32px, 4vw, 40px);
        }
        .nf-rv-scroller { position: relative; }
        .nf-rv-row {
          display: flex; gap: 22px; align-items: stretch;
          min-width: 0; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none;
          scroll-behavior: smooth; overscroll-behavior-inline: contain; -webkit-overflow-scrolling: touch;
          padding: 8px 2px 4px;
        }
        .nf-rv-row::-webkit-scrollbar { display: none; }
        .nf-rv-card { flex: 0 0 calc((100% - 44px) / 3); min-width: 0; scroll-snap-align: start; }
        .nf-rv-stars { display: flex; gap: 3px; min-height: 15px; margin: 0 0 12px 4px; }
        .nf-rv-who { display: flex; align-items: center; gap: 12px; min-height: 72px; margin: 0 4px 0; position: relative; z-index: 1; }
        .nf-rv-avatar {
          width: 64px; height: 64px; flex-shrink: 0; display: grid; place-items: center;
          margin-bottom: -22px; border: 3px solid #fff; border-radius: 50%; background: #C7922E; color: #2F4A3A;
          font-size: 16px; font-weight: 700; letter-spacing: 0.04em;
          box-shadow: 0 6px 16px rgba(47, 74, 58, 0.12);
        }
        .nf-rv-name { margin: 0; color: #2F4A3A; font-size: 14px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
        .nf-rv-role {
          display: inline-flex; margin-top: 3px; color: #2F4A3A; font-size: 14px; font-weight: 500;
          text-decoration: none;
        }
        .nf-rv-role:hover { text-decoration: underline; text-underline-offset: 3px; }
        .nf-rv-role:focus-visible, .nf-rv-nav:focus-visible, .nf-rv-retry:focus-visible {
          outline: 3px solid #C7922E; outline-offset: 3px;
        }
        .nf-rv-quote {
          min-height: 196px; padding: 36px 22px 24px; border-radius: 18px; background: #2F4A3A;
        }
        .nf-rv .nf-rv-quote p {
          margin: 0; color: #F6F3EE; font-size: 16px; font-weight: 400; line-height: 1.7;
        }
        .nf-rv-empty { max-width: 440px; min-height: 0; margin: 0 auto; padding: 28px 22px; text-align: center; }
        .nf-rv-date { margin-top: 14px !important; color: rgba(246, 243, 238, 0.72); font-size: 12px !important; }
        .nf-rv-controls {
          display: flex; align-items: center; justify-content: center; gap: 16px;
          min-height: 48px; margin-top: 18px;
        }
        .nf-rv-nav {
          flex: 0 0 44px; width: 44px; height: 44px; padding: 0;
          display: flex; align-items: center; justify-content: center;
          border: 1px solid #D8D4CB; border-radius: 50%; background: #fff; color: #2F4A3A; cursor: pointer;
        }
        .nf-rv-nav:disabled { opacity: 0.28; cursor: default; }
        .nf-rv-hint { color: #6E736F; font-size: 13px; text-align: center; }
        .nf-rv-state { min-height: 140px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; text-align: center; }
        .nf-rv-state p { margin: 0; font-size: 16px; }
        .nf-rv-retry {
          min-height: 44px; padding: 0 22px; border: 0; border-radius: 12px;
          background: #2F4A3A; color: #F6F3EE; font: 500 16px var(--font-sans); cursor: pointer;
        }
        .nf-rv-skel { min-height: 280px; border-radius: 18px; background: #E9E5DD; animation: nfRvPulse 1.4s ease-in-out infinite; }
        @keyframes nfRvPulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.55; } }
        @media (max-width: 980px) {
          .nf-rv-card { flex-basis: calc((100% - 22px) / 2); }
          .nf-rv-wrap { width: min(1120px, calc(100% - 48px)); }
        }
        @media (max-width: 680px) {
          .nf-rv { padding: 48px 0 56px; }
          .nf-rv-wrap { width: calc(100% - 32px); }
          .nf-rv-head { margin-bottom: 24px; }
          .nf-rv-card { flex-basis: 88%; }
          .nf-rv-row { gap: 12px; padding: 6px 1px 12px; }
          .nf-rv-quote { min-height: 176px; padding: 32px 18px 20px; border-radius: 14px; }
          .nf-rv .nf-rv-quote p { font-size: 15px; line-height: 1.6; }
          .nf-rv-who { gap: 10px; }
          .nf-rv-avatar { width: 56px; height: 56px; }
          .nf-rv-controls { justify-content: space-between; gap: 8px; margin-top: 8px; }
          .nf-rv-nav { flex-basis: 42px; width: 42px; height: 42px; }
          .nf-rv-hint { font-size: 12px; }
        }
        @media (max-width: 360px) {
          .nf-rv-wrap { width: calc(100% - 24px); }
          .nf-rv-card { flex-basis: 94%; }
          .nf-rv-controls { gap: 6px; }
          .nf-rv-hint { font-size: 11px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .nf-rv-row { scroll-behavior: auto; }
          .nf-rv-skel { animation: none; }
        }
      `}</style>
    </section>
  )
}
