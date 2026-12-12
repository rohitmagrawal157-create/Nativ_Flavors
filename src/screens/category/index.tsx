'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { LuCheck, LuChevronDown, LuHeart } from 'react-icons/lu'
import { API_BASE_URL } from '@/lib/env'
import { Link, useSearchParams } from '@/lib/router'
import { addToCart } from '@/api/cart.api'
import { isWishlisted, toggleWishlist } from '@/api/wishlist.api'
import { blankPhoto } from '@/lib/blank-photo'
import NavbarOne from '@/components/navbar/navbar-one'
import FooterOne from '@/components/footer/footer-one'
import ScrollToTop from '@/components/scroll-to-top'

type Cat = { id: number; name: string; image: string }

type Item = {
  id: number
  name: string
  price: number
  mrp: number | null
  discount: number | null
  image: string
  weight: string
  features: string[]
}

const SORTS = [
  { id: 'listed', label: 'Featured' },
  { id: 'az', label: 'Alphabetically, A-Z' },
  { id: 'za', label: 'Alphabetically, Z-A' },
  { id: 'low', label: 'Price, low to high' },
  { id: 'high', label: 'Price, high to low' },
]

const CATEGORY_BANNERS: Record<number, string> = {
  1: 'https://images.unsplash.com/photo-1707424124274-689499bbe5e9?q=80&w=2070&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
  2: 'https://media.istockphoto.com/id/1150297854/photo/variety-of-sweeteners-stevia-sugar-pollen-and-honey.jpg?s=1024x1024&w=is&k=20&c=NUYxcY4v2V1fYqsBbg0McsvrJLBz103XSqGTLa8w5fQ=',
  3: 'https://media.istockphoto.com/id/1338316873/photo/image-ceramic-pickle-lidded-pots-hessian-covered-glass-jar-of-green-mango-chutney-recipe.jpg?s=1024x1024&w=is&k=20&c=4H4_eRGxdmfpr4c7RuZyUvz9wBuq8nGU1oAf1zbt12k=',
  5: 'https://images.unsplash.com/photo-1699294049916-05caf7277f7f?q=80&w=2070&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
  6: 'https://media.istockphoto.com/id/465622812/photo/flour-background.jpg?s=1024x1024&w=is&k=20&c=-ZCsYiawnqR6P8Bc2QDgPRUHJ_19pNgGyPRbRaWONKw=',
  8: 'https://media.istockphoto.com/id/665922452/photo/gulkand-also-known-as-gulqand-is-a-sweet-preserve-of-rose-petals-popular-in-india-usually-used.jpg?s=1024x1024&w=is&k=20&c=nQLdumcO03Ps4R8IezF9vzBF0TIQ5Y98H9IsFVGPuX4=',
  10: 'https://plus.unsplash.com/premium_photo-1705808668311-45ee3d6612b5?q=80&w=2069&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D',
}

const CATEGORY_BANNERS_BY_NAME: Record<string, string> = {
  'desi pure ghee': CATEGORY_BANNERS[1],
  'natural sweetners': CATEGORY_BANNERS[2],
  'natural sweeteners': CATEGORY_BANNERS[2],
  pickles: CATEGORY_BANNERS[3],
  'morning snacks (breakfast)': CATEGORY_BANNERS[5],
  'morning snacks': CATEGORY_BANNERS[5],
  atta: CATEGORY_BANNERS[6],
  'beat the heat': CATEGORY_BANNERS[8],
  'combo offers': CATEGORY_BANNERS[10],
  'combo offer': CATEGORY_BANNERS[10],
}

function bannerFor(id: number, name: string) {
  return CATEGORY_BANNERS[id] || CATEGORY_BANNERS_BY_NAME[name.toLowerCase()] || ''
}

function plain(value: unknown) {
  if (value && typeof value === 'object' && 'name' in value) {
    return plain((value as { name?: unknown }).name)
  }
  return String(value ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/gi, '&')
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

function imageFrom(row: Record<string, unknown>) {
  const images = Array.isArray(row.images) ? row.images.map((item) => plain(item)).filter(Boolean) : []
  if (images[0]) return images[0]
  const direct = plain(row.image_url || row.image)
  if (direct) return direct
  const variants = Array.isArray(row.variants) ? row.variants : []
  for (const variant of variants) {
    if (!variant || typeof variant !== 'object') continue
    const src = plain((variant as { image?: unknown }).image)
    if (src) return src
  }
  return ''
}

function toItem(row: Record<string, unknown>): Item | null {
  const id = Number(row.product_id ?? row.id)
  const name = plain(row.name)
  if (!Number.isFinite(id) || id <= 0 || !name) return null
  const price = money(row.price ?? row.product_price)
  const mrpRaw = money(row.original_price ?? row.mrp)
  const mrp = mrpRaw > price && price > 0 ? mrpRaw : null
  const discount = mrp ? Math.round(((mrp - price) / mrp) * 100) : null
  return {
    id,
    name,
    price,
    mrp,
    discount: discount && discount > 0 ? discount : null,
    image: imageFrom(row),
    weight: packLabel(plain(row.details), name),
    features: featuresFrom(plain(row.features)),
  }
}

function rowsFrom(json: unknown): Record<string, unknown>[] {
  if (json && typeof json === 'object' && Array.isArray((json as { data?: unknown }).data)) {
    return (json as { data: Record<string, unknown>[] }).data
  }
  return []
}

function mediaUrl(raw: string) {
  const value = raw.trim()
  if (!value) return ''
  if (/^(https?:)?\/\//i.test(value) || value.startsWith('data:')) return value
  if (value.startsWith('/')) return `${API_BASE_URL}${value}`
  return `${API_BASE_URL}/${value.replace(/^\.?\//, '')}`
}

async function loadShop(id: number) {
  const headers = { Accept: 'application/json' }
  const [catRes, prodRes, allRes] = await Promise.all([
    fetch(`${API_BASE_URL}/api/navbar-categories`, { headers }),
    fetch(`${API_BASE_URL}/api/categories/${id}/all-products`, { headers }),
    fetch(`${API_BASE_URL}/api/products`, { headers }),
  ])
  const cats = rowsFrom(catRes.ok ? await catRes.json() : null)
    .map((row) => {
      const id = Number(row.id) || 0
      const name = plain(row.name)
      return {
        id,
        name,
        image: bannerFor(id, name) || mediaUrl(plain(row.image_url || row.image || row.banner_image)),
      }
    })
    .filter((row) => row.id && row.name)
  const rich = new Map<number, Record<string, unknown>>()
  for (const row of rowsFrom(allRes.ok ? await allRes.json() : null)) {
    const productId = Number(row.product_id ?? row.id)
    if (productId > 0) rich.set(productId, row)
  }
  const items = rowsFrom(prodRes.ok ? await prodRes.json() : null)
    .map((row) => toItem(rich.get(Number(row.product_id ?? row.id)) || row))
    .filter((item): item is Item => item !== null)
  return { cats, items }
}

function ProductCard({ item }: { item: Item }) {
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
            className="absolute inset-0 block h-full w-full object-cover"
            style={{ width: '100%', height: '100%', maxWidth: 'none', objectFit: 'cover' }}
            onError={() => setPhoto(blankPhoto)}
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
          <LuHeart size={16} strokeWidth={1.75} fill={wished ? 'currentColor' : 'none'} aria-hidden />
        </button>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1 px-3 pt-3 pb-2.5 max-[640px]:px-2.5 max-[640px]:pt-2.5">
        <h3 className="m-0 line-clamp-2" style={{ height: '2.5em', fontSize: 15, lineHeight: 1.25, fontFamily: 'var(--font-sans)', fontWeight: 600, color: '#243028' }}>
          <Link to={`/product-details/${item.id}`} className="text-inherit no-underline">{item.name}</Link>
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

export default function CategoryPage() {
  const [params] = useSearchParams()
  const id = Number(params.get('id') || 0)
  const [cats, setCats] = useState<Cat[]>([])
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [sort, setSort] = useState('listed')
  const [sortOpen, setSortOpen] = useState(false)
  const sortRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setFailed(false)
    setSort('listed')
    setSortOpen(false)
    loadShop(id)
      .then((result) => {
        if (!alive) return
        setCats(result.cats)
        setItems(result.items)
        setFailed(!result.cats.some((cat) => cat.id === id))
      })
      .catch(() => {
        if (!alive) return
        setFailed(true)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => { alive = false }
  }, [id])

  useEffect(() => {
    if (!sortOpen) return
    const onPointer = (event: PointerEvent) => {
      if (!sortRef.current?.contains(event.target as Node)) setSortOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSortOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [sortOpen])

  const shown = useMemo(() => {
    const list = [...items]
    if (sort === 'low') list.sort((a, b) => a.price - b.price)
    if (sort === 'high') list.sort((a, b) => b.price - a.price)
    if (sort === 'az') list.sort((a, b) => a.name.localeCompare(b.name))
    if (sort === 'za') list.sort((a, b) => b.name.localeCompare(a.name))
    return list
  }, [items, sort])

  const current = cats.find((cat) => cat.id === id)
  const sortLabel = SORTS.find((option) => option.id === sort)?.label || 'Featured'
  const countLabel = loading
    ? 'Loading'
    : `${shown.length} ${shown.length === 1 ? 'product' : 'products'}`

  return (
    <div className="w-full overflow-x-clip bg-milk font-sans text-ink">
      <NavbarOne />
      <div className="nf-cat-banner">
        {current?.image ? (
          <img
            src={current.image}
            alt=""
            decoding="async"
            loading="eager"
            fetchPriority="high"
            referrerPolicy="no-referrer"
          />
        ) : null}
        <div className="nf-cat-banner-copy">
          <div className="nf-cat-banner-title">
            <p>Shop</p>
            <h1>{current?.name || (loading ? 'Loading' : 'Category')}</h1>
          </div>
        </div>
      </div>

      <div className="nf-plp mx-auto w-full max-w-[1520px]">
        <div className="nf-plp-main">
          <div className="nf-plp-head">
            <p className="nf-plp-count">{countLabel}</p>
            <div className="nf-plp-sort" ref={sortRef}>
              <span className="nf-plp-sort-label">Sort</span>
              <button
                type="button"
                className="nf-plp-sort-btn"
                aria-haspopup="listbox"
                aria-expanded={sortOpen}
                onClick={() => setSortOpen((open) => !open)}
              >
                <span>{sortLabel}</span>
                <LuChevronDown size={16} aria-hidden />
              </button>
              {sortOpen ? (
                <div className="nf-plp-sort-menu" role="listbox" aria-label="Sort">
                  {SORTS.map((option) => {
                    const on = sort === option.id
                    return (
                      <button
                        key={option.id}
                        type="button"
                        className="nf-plp-sort-option"
                        role="option"
                        aria-selected={on}
                        onClick={() => {
                          setSort(option.id)
                          setSortOpen(false)
                        }}
                      >
                        {on ? <LuCheck size={15} aria-hidden /> : <span className="nf-plp-sort-gap" aria-hidden />}
                        {option.label}
                      </button>
                    )
                  })}
                </div>
              ) : null}
            </div>
          </div>

          {failed ? (
            <p className="m-0">This category could not be loaded.</p>
          ) : loading ? (
            <div className="nf-plp-grid">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="min-h-[280px] animate-pulse bg-white" />
              ))}
            </div>
          ) : shown.length === 0 ? (
            <p className="m-0">No products in this category yet.</p>
          ) : (
            <div className="nf-plp-grid">
              {shown.map((item) => <ProductCard key={item.id} item={item} />)}
            </div>
          )}
        </div>
      </div>
      <FooterOne />
      <ScrollToTop />
    </div>
  )
}
