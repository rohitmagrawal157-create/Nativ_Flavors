'use client'

import { useEffect, useState } from 'react'
import { LuHeart } from 'react-icons/lu'
import { Link } from '@/lib/router'
import { addToCart } from '@/api/cart.api'
import { isWishlisted, toggleWishlist } from '@/api/wishlist.api'
import { blankPhoto } from '@/lib/blank-photo'
import { StarRating } from '@/components/product-details/StarRating'

export type ListingCardItem = {
  id: number
  name: string
  price: number
  mrp: number | null
  discount: number | null
  image: string
  weight: string
  features?: string[]
  rating?: number | null
  reviews?: number | null
}

function rupee(value: number) {
  return '₹' + Math.round(value).toLocaleString('en-IN')
}

function sizeBadge(weight: string) {
  const first = weight.split('/')[0]?.trim() || ''
  if (!first || /^default$/i.test(first)) return ''
  const match = first.match(/^(\d+(?:\.\d+)?)\s*(kg|gm|g|ml|l)$/i)
  if (!match) return first
  const amount = Number(match[1])
  const unit = match[2].toLowerCase()
  if (unit === 'l') return `${amount} Liter`
  if (unit === 'ml') return `${amount} ml`
  if (unit === 'kg') return `${amount} kg`
  if (unit === 'gm' || unit === 'g') return `${amount}g`
  return first
}

type Props = {
  item: ListingCardItem
  eager?: boolean
}

export default function ProductListingCard({ item, eager }: Props) {
  const [wished, setWished] = useState(false)
  const [busy, setBusy] = useState<null | 'cart' | 'wish'>(null)
  const [note, setNote] = useState('')
  const [photo, setPhoto] = useState(item.image || blankPhoto)

  useEffect(() => {
    const sync = () => setWished(isWishlisted(item.id))
    sync()
    window.addEventListener('wishlist:changed', sync)
    return () => window.removeEventListener('wishlist:changed', sync)
  }, [item.id])

  useEffect(() => {
    setPhoto(item.image || blankPhoto)
  }, [item.image])

  const save = async () => {
    if (busy) return
    setBusy('wish')
    try {
      const next = await toggleWishlist(item.id)
      setWished(next.productIds.includes(item.id))
    } catch {
      setNote('Could not update wishlist')
    } finally {
      setBusy(null)
    }
  }

  const add = async () => {
    if (busy) return
    setBusy('cart')
    setNote('')
    try {
      await addToCart(item.id, 1)
      setNote('Added to cart')
    } catch {
      setNote('Could not add to cart')
    } finally {
      setBusy(null)
    }
  }

  const pack = sizeBadge(item.weight)
  const rating = Number(item.rating) || 0
  const reviews = Number(item.reviews) || 0
  const showRating = rating > 0 && reviews > 0

  return (
    <article className="nf-list-card">
      <div className="nf-list-card-media">
        <Link to={`/product-details/${item.id}`} className="nf-list-card-photo" aria-label={item.name}>
          <img
            src={photo}
            alt=""
            width={480}
            height={520}
            decoding="async"
            loading={eager ? 'eager' : 'lazy'}
            fetchPriority={eager ? 'high' : 'low'}
            onError={() => setPhoto(blankPhoto)}
          />
        </Link>

        <button
          type="button"
          className="nf-list-card-wish"
          aria-label={wished ? `Remove ${item.name} from wishlist` : `Save ${item.name} to wishlist`}
          aria-pressed={wished}
          disabled={busy === 'wish'}
          onClick={save}
        >
          <LuHeart size={16} strokeWidth={1.75} fill={wished ? 'currentColor' : 'none'} aria-hidden />
        </button>

        {item.discount ? (
          <span className="nf-list-card-sale">Sale</span>
        ) : null}

        {pack ? (
          <span className="nf-list-card-size">{pack}</span>
        ) : null}
      </div>

      <div className="nf-list-card-body">
        {showRating ? (
          <div className="nf-list-card-rating">
            <StarRating rating={rating} size={14} color="#C7922E" />
            <span>{reviews} {reviews === 1 ? 'review' : 'reviews'}</span>
          </div>
        ) : null}

        <h3 className="nf-list-card-title">
          <Link to={`/product-details/${item.id}`}>{item.name}</Link>
        </h3>

        {item.features && item.features.length > 0 ? (
          <ul className="nf-list-card-features" aria-label="Features">
            {item.features.slice(0, 2).map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
        ) : null}

        <div className="nf-list-card-price">
          {item.mrp ? <span className="nf-list-card-mrp">{rupee(item.mrp)}</span> : null}
          <span className="nf-list-card-now">
            {item.price > 0 ? `${rupee(item.price)}/-` : 'Price on request'}
          </span>
          {item.discount ? (
            <span className="nf-list-card-off">-{item.discount}% OFF</span>
          ) : null}
        </div>

        <button
          type="button"
          className="nf-list-card-add"
          disabled={busy === 'cart'}
          onClick={add}
          aria-label={`Add ${item.name} to cart`}
        >
          {note === 'Added to cart' ? 'ADDED' : 'ADD TO CART'}
        </button>

        {note && note !== 'Added to cart' ? (
          <p className="nf-list-card-note">{note}</p>
        ) : null}
      </div>
    </article>
  )
}
