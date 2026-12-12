'use client'

import { useCallback, useEffect, useState } from 'react'
import { LuHeart } from 'react-icons/lu'
import { API_BASE_URL } from '@/lib/env'
import { Link } from '@/lib/router'
import { addToCart } from '@/api/cart.api'
import { isWishlisted, toggleWishlist } from '@/api/wishlist.api'
import { blankPhoto } from '@/lib/blank-photo'
const placeholderImg = blankPhoto

const API_URL = `${API_BASE_URL}/api/products`

type ApiProduct = Record<string, unknown>

type Listing = {
  id: number
  name: string
  category: string
  price: number
  mrp: number | null
  discount: number | null
  image: string
  weight: string
  features: string[]
}

function rowsFrom(json: unknown): ApiProduct[] {
  if (json && typeof json === 'object' && Array.isArray((json as { data?: unknown }).data)) {
    return (json as { data: ApiProduct[] }).data
  }
  if (Array.isArray(json)) return json as ApiProduct[]
  return []
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function plain(value: unknown) {
  return String(value ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim()
}

function money(value: unknown) {
  const num = typeof value === 'number' ? value : parseFloat(String(value ?? '').replace(/[^0-9.]/g, ''))
  return Number.isFinite(num) ? num : 0
}

function rupee(value: number) {
  return '₹' + Math.round(value).toLocaleString('en-IN')
}

function packLabel(details: string, name: string) {
  const net = details.match(/net\s*weight\s*:\s*([^•\n]+)/i)
  let source = net ? net[1].split('(')[0] : ''
  if (!source) {
    const named = [...name.matchAll(/(\d+(?:\.\d+)?)\s*(kg|gm|g|ml|l)\b/gi)]
    if (named.length === 1) source = named[0][0]
  }
  const labels: string[] = []
  for (const match of source.matchAll(/(\d+(?:\.\d+)?)\s*(kg|gm|g|ml|l)\b/gi)) {
    const unit = match[2].toLowerCase() === 'gm' ? 'g' : match[2].toLowerCase()
    const label = `${Number(match[1])}${unit}`
    if (!labels.includes(label)) labels.push(label)
  }
  return labels.join(' / ')
}

function featuresFrom(value: string) {
  return value
    .split(/•|·|\n/)
    .map((part) => part.replace(/^[-–]\s*/, '').trim())
    .filter((part) => part.length > 2 && !/^(check|test|todo|updated|sample|lorem)$/i.test(part))
    .slice(0, 2)
}

function toListing(row: ApiProduct): Listing | null {
  const id = Number(row.product_id ?? row.id)
  const name = plain(row.name)
  if (!Number.isFinite(id) || id <= 0 || !name) return null

  const price = money(row.price ?? row.product_price)
  const mrpRaw = money(row.original_price ?? row.mrp)
  const mrp = mrpRaw > price && price > 0 ? mrpRaw : null
  const discount = mrp ? Math.round(((mrp - price) / mrp) * 100) : null
  const images = Array.isArray(row.images) ? row.images.map((item) => plain(item)).filter(Boolean) : []
  const image = images[0] || plain(row.image_url || row.image)

  return {
    id,
    name,
    category: plain(row.category ?? row.category_name),
    price,
    mrp,
    discount: discount && discount > 0 ? discount : null,
    image,
    weight: packLabel(plain(row.details), name),
    features: featuresFrom(plain(row.features)),
  }
}

async function fetchProductList(): Promise<ApiProduct[]> {
  const headers = { Accept: 'application/json' }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const res = await fetch(API_URL, { headers })
      if (res.ok) {
        const json = await res.json()
        const list = rowsFrom(json)
        if (list.length || (json as { status?: boolean })?.status !== false) return list
      }
    } catch {
      // The shop list sometimes drops the connection. Try again, then the category lists.
    }
    if (attempt < 2) await wait(350 * (attempt + 1))
  }

  const categoryRes = await fetch(`${API_BASE_URL}/api/categories`, { headers })
  if (!categoryRes.ok) return []
  const categoryJson = await categoryRes.json()
  const ids = rowsFrom(categoryJson).map((row) => row.id).filter(Boolean)
  const groups = await Promise.all(ids.map(async (id) => {
    const res = await fetch(`${API_BASE_URL}/api/categories/${id}/products`, { headers })
    if (!res.ok) return []
    return rowsFrom(await res.json())
  }))

  const seen = new Set<number>()
  const merged: ApiProduct[] = []
  for (const row of groups.flat()) {
    const id = Number(row.product_id ?? row.id)
    if (!Number.isFinite(id) || seen.has(id)) continue
    seen.add(id)
    merged.push(row)
  }
  return merged
}

function SkeletonCard() {
  return <div className="min-h-[360px] animate-pulse rounded-2xl border border-[#E6E2DA] bg-[#E9E5DD]" aria-hidden="true" />
}

function ProductCard({ item, eager }: { item: Listing; eager?: boolean }) {
  const [wished, setWished] = useState(false)
  const [busy, setBusy] = useState<null | 'cart' | 'wish'>(null)
  const [note, setNote] = useState('')
  const [photo, setPhoto] = useState(item.image || placeholderImg)

  useEffect(() => {
    const sync = () => setWished(isWishlisted(item.id))
    sync()
    window.addEventListener('wishlist:changed', sync)
    return () => window.removeEventListener('wishlist:changed', sync)
  }, [item.id])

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

  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#E6E2DA] bg-white">
      <div className="relative m-0 aspect-[1/1.08] w-full shrink-0 overflow-hidden bg-[#F3F0EA] p-0 max-[640px]:aspect-square">
        {item.discount ? (
          <span className="absolute top-2.5 left-2.5 z-10 rounded-full bg-[#E5F2E8] px-2 py-1 text-xs font-semibold text-forest">{item.discount}% off</span>
        ) : null}
        <Link to={`/product-details/${item.id}`} className="absolute inset-0 m-0 block p-0" aria-label={item.name}>
          <img
            src={photo}
            alt=""
            width={480}
            height={520}
            className="absolute inset-0 m-0 block h-full w-full max-w-none border-0 p-0 object-cover object-center"
            style={{ width: '100%', height: '100%', maxWidth: 'none', margin: 0, padding: 0, objectFit: 'cover' }}
            decoding="async"
            loading={eager ? 'eager' : 'lazy'}
            fetchPriority={eager ? 'high' : 'low'}
            onError={() => setPhoto(placeholderImg)}
          />
        </Link>
        <button
          type="button"
          className="absolute top-2.5 right-2.5 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E0D8] bg-white text-forest focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-turmeric disabled:cursor-wait disabled:opacity-60"
          aria-label={wished ? `Remove ${item.name} from wishlist` : `Save ${item.name} to wishlist`}
          aria-pressed={wished}
          disabled={busy === 'wish'}
          onClick={save}
        >
          <LuHeart size={16} strokeWidth={1.75} fill={wished ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1 px-3 pt-3 pb-2.5 max-[640px]:px-2.5 max-[640px]:pt-2.5">
        <h3 className="m-0 h-[2.5em] text-[15px] font-semibold leading-tight text-[#243028] line-clamp-2 max-[640px]:h-[2.6em] max-[640px]:text-[13px]">
          <Link to={`/product-details/${item.id}`} className="text-inherit no-underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-turmeric">{item.name}</Link>
        </h3>
        <ul className="m-0 flex h-[2.5em] list-none flex-col gap-px p-0 max-[640px]:hidden" aria-label={item.features.length ? 'Features' : undefined}>
          {item.features.map((feature) => (
            <li key={feature} className="relative truncate pl-3 text-xs leading-snug text-ink before:absolute before:top-[0.45em] before:left-0 before:h-[5px] before:w-[5px] before:rounded-full before:bg-forest before:content-['']">
              {feature}
            </li>
          ))}
        </ul>
        <p className="m-0 mt-0.5 flex h-7 items-baseline gap-2 max-[640px]:gap-1.5">
          <span className="text-[22px] font-bold tracking-tight text-forest max-[640px]:text-lg">{item.price > 0 ? rupee(item.price) : 'Price on request'}</span>
          {item.mrp ? <span className="text-sm font-medium text-stone line-through max-[640px]:text-xs">{rupee(item.mrp)}</span> : null}
        </p>
        <div className={item.weight ? 'mt-auto flex h-11 flex-row items-center gap-2 max-[640px]:h-10' : 'mt-auto'}>
          {item.weight ? <span className="flex h-11 min-w-0 flex-1 items-center justify-center overflow-hidden rounded-[10px] border border-[#E4E0D8] bg-white px-2 text-center text-sm font-medium text-forest max-[640px]:h-10 max-[640px]:text-xs">{item.weight}</span> : null}
          <button
            type="button"
            className={item.weight
              ? 'h-11 w-[92px] shrink-0 rounded-[10px] border-0 font-sans text-sm font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-turmeric max-[640px]:h-10 max-[640px]:w-16'
              : 'h-11 w-full rounded-[10px] border-0 font-sans text-sm font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-turmeric max-[640px]:h-10'}
            style={{
              backgroundColor: '#2F4A3A',
              color: '#F6F3EE',
              fontWeight: 600,
              padding: 0,
              cursor: busy === 'cart' ? 'wait' : 'pointer',
              opacity: busy === 'cart' ? 0.7 : 1,
            }}
            disabled={busy === 'cart'}
            onClick={add}
            aria-label={`Add ${item.name} to cart`}
          >
            {note === 'Added to cart' ? 'Added' : 'Add'}
          </button>
        </div>
        {note && note !== 'Added to cart' ? <p className="m-0 text-xs text-husk">{note}</p> : null}
      </div>
    </article>
  )
}

export default function NewProducts() {
  const [items, setItems] = useState<Listing[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const fetchProducts = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const list = (await fetchProductList()).map(toListing).filter((item): item is Listing => item !== null)
      setItems(list)
      setError(list.length === 0)
    } catch {
      setItems([])
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchProducts() }, [fetchProducts])

  return (
    <section className="s-py-25-100 bg-milk px-0 pt-14 pb-10 font-sans text-ink max-[860px]:pt-10 max-[860px]:pb-7" aria-labelledby="np-heading">
      <div className="mx-auto max-w-[1720px] px-6 max-[640px]:px-4">
        <div className="nf-block-copy mx-auto mb-6 max-w-xl text-center">
          <h2 id="np-heading" className="m-0 font-serif text-[40px] font-semibold leading-tight text-forest max-[860px]:text-[32px]">New Products</h2>
          <p className="mt-3 text-[15px] leading-relaxed text-ink">
            {loading ? 'Loading the shop list.' : `${items.length} foods currently in the shop.`}
          </p>
        </div>

        {error ? (
          <div className="px-4 py-7 text-center" role="status">
            <p className="mb-3">Products are taking a moment. Please try again.</p>
            <button type="button" className="min-h-11 cursor-pointer rounded-xl border-0 bg-forest px-5 font-sans text-sm font-semibold text-milk focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-turmeric" onClick={fetchProducts}>Retry</button>
          </div>
        ) : (
          <div className="nf-block-photo grid grid-cols-4 items-stretch gap-4 max-[1024px]:grid-cols-3 max-[860px]:grid-cols-2 max-[640px]:gap-3">
            {loading
              ? Array.from({ length: 8 }, (_, index) => <SkeletonCard key={index} />)
              : items.map((item, index) => <ProductCard key={item.id} item={item} eager={index < 4} />)}
          </div>
        )}
      </div>
    </section>
  )
}

