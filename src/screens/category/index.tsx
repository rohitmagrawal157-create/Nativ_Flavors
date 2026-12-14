'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { LuCheck, LuChevronDown, LuLayoutList, LuX } from 'react-icons/lu'
import { API_BASE_URL } from '@/lib/env'
import { Link, useSearchParams } from '@/lib/router'
import NavbarOne from '@/components/navbar/navbar-one'
import FooterOne from '@/components/footer/footer-one'
import ScrollToTop from '@/components/scroll-to-top'
import ProductListingCard, { type ListingCardItem } from '@/components/product/listing-card'

type Cat = { id: number; name: string; image: string }

type Item = ListingCardItem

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

function featuresFrom(value: string) {
  return value
    .split(/•|·|\n/)
    .map((part) => part.replace(/^[-–]\s*/, '').trim())
    .filter((part) => part.length > 2 && !/^(check|test|todo|updated|sample|lorem)$/i.test(part))
    .slice(0, 2)
}

function packLabel(details: string, name: string, variants: unknown) {
  const net = details.match(/net\s*weight\s*:\s*([^•\n]+)/i)
  let source = net ? net[1].split('(')[0] : ''
  if (!source) {
    const named = [...name.matchAll(/(\d+(?:\.\d+)?)\s*(kg|gm|g|ml|l)\b/gi)]
    if (named.length === 1) source = named[0][0]
  }
  if (!source && Array.isArray(variants)) {
    for (const variant of variants) {
      if (!variant || typeof variant !== 'object') continue
      const size = plain((variant as { size?: unknown }).size)
      if (size && !/^default$/i.test(size) && /(\d+(?:\.\d+)?)\s*(kg|gm|g|ml|l)\b/i.test(size)) {
        source = size
        break
      }
    }
  }
  const labels: string[] = []
  for (const match of source.matchAll(/(\d+(?:\.\d+)?)\s*(kg|gm|g|ml|l)\b/gi)) {
    const unit = match[2].toLowerCase() === 'gm' ? 'g' : match[2].toLowerCase()
    const label = `${Number(match[1])}${unit}`
    if (!labels.includes(label)) labels.push(label)
  }
  return labels.join(' / ')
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
  const discountPct = Number(row.discount_percentage)
  const discount = mrp
    ? Math.round(((mrp - price) / mrp) * 100)
    : Number.isFinite(discountPct) && discountPct > 0
      ? Math.round(discountPct)
      : null
  const rating = money(row.average_rating ?? row.rating)
  const reviews = Math.max(0, Math.round(money(row.total_reviews)))
  return {
    id,
    name,
    price,
    mrp,
    discount: discount && discount > 0 ? discount : null,
    image: imageFrom(row),
    weight: packLabel(plain(row.details), name, row.variants),
    features: featuresFrom(plain(row.features || row.details)),
    rating: rating > 0 ? rating : null,
    reviews: reviews > 0 ? reviews : null,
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

export default function CategoryPage() {
  const [params] = useSearchParams()
  const id = Number(params.get('id') || 0)
  const [cats, setCats] = useState<Cat[]>([])
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [sort, setSort] = useState('listed')
  const [sortOpen, setSortOpen] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [priceMin, setPriceMin] = useState(0)
  const [priceMax, setPriceMax] = useState(0)
  const sortRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setFailed(false)
    setSort('listed')
    setSortOpen(false)
    setFilterOpen(false)
    loadShop(id)
      .then((result) => {
        if (!alive) return
        setCats(result.cats)
        setItems(result.items)
        const prices = result.items.map((item) => item.price).filter((price) => price > 0)
        const low = prices.length ? Math.floor(Math.min(...prices)) : 0
        const high = prices.length ? Math.ceil(Math.max(...prices)) : 0
        setPriceMin(low)
        setPriceMax(high)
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

  useEffect(() => {
    if (!filterOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFilterOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', onKey)
    }
  }, [filterOpen])

  const priceBounds = useMemo(() => {
    const prices = items.map((item) => item.price).filter((price) => price > 0)
    if (!prices.length) return { low: 0, high: 0 }
    return { low: Math.floor(Math.min(...prices)), high: Math.ceil(Math.max(...prices)) }
  }, [items])

  const shown = useMemo(() => {
    const list = items.filter((item) => {
      if (priceBounds.high <= 0) return true
      return item.price >= priceMin && item.price <= priceMax
    })
    if (sort === 'low') list.sort((a, b) => a.price - b.price)
    if (sort === 'high') list.sort((a, b) => b.price - a.price)
    if (sort === 'az') list.sort((a, b) => a.name.localeCompare(b.name))
    if (sort === 'za') list.sort((a, b) => b.name.localeCompare(a.name))
    return list
  }, [items, sort, priceMin, priceMax, priceBounds.high])

  const current = cats.find((cat) => cat.id === id)
  const sortLabel = SORTS.find((option) => option.id === sort)?.label || 'Featured'
  const countLabel = loading
    ? 'Loading'
    : `${shown.length} ${shown.length === 1 ? 'product' : 'products'}`
  const priceFilterActive = priceBounds.high > 0 && (priceMin > priceBounds.low || priceMax < priceBounds.high)

  const resetPrice = () => {
    setPriceMin(priceBounds.low)
    setPriceMax(priceBounds.high)
  }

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
      </div>

      <div className={`nf-plp mx-auto w-full max-w-[1520px]${filterOpen ? ' is-filter-open' : ''}`}>
        <aside
          id="nf-plp-filter-panel"
          className={`nf-plp-filter${filterOpen ? ' is-open' : ''}`}
          aria-label="Product filters"
        >
          <div className="nf-plp-filter-bar">
            <div>
              <p className="nf-plp-filter-kicker">Refine</p>
              <h2>Filters</h2>
            </div>
            <button
              type="button"
              className="nf-plp-filter-close"
              aria-label="Close filters"
              onClick={() => setFilterOpen(false)}
            >
              <LuX size={20} strokeWidth={1.75} aria-hidden />
            </button>
          </div>

          <div className="nf-plp-filter-body">
            <section className="nf-plp-filter-block" aria-labelledby="nf-plp-filter-price">
              <div className="nf-plp-filter-price-head">
                <h3 id="nf-plp-filter-price">Price</h3>
                {priceFilterActive ? (
                  <button type="button" className="nf-plp-filter-reset" onClick={resetPrice}>
                    Reset
                  </button>
                ) : null}
              </div>
              {priceBounds.high > 0 ? (
                <div className="nf-plp-price-inputs">
                  <label>
                    <span>From</span>
                    <input
                      type="number"
                      min={priceBounds.low}
                      max={priceMax}
                      value={priceMin}
                      onChange={(event) => {
                        const next = Number(event.target.value)
                        if (!Number.isFinite(next)) return
                        setPriceMin(Math.min(Math.max(next, priceBounds.low), priceMax))
                      }}
                    />
                  </label>
                  <label>
                    <span>To</span>
                    <input
                      type="number"
                      min={priceMin}
                      max={priceBounds.high}
                      value={priceMax}
                      onChange={(event) => {
                        const next = Number(event.target.value)
                        if (!Number.isFinite(next)) return
                        setPriceMax(Math.max(Math.min(next, priceBounds.high), priceMin))
                      }}
                    />
                  </label>
                </div>
              ) : (
                <p className="nf-plp-filter-empty">Price filter available once products load.</p>
              )}
            </section>

            <section className="nf-plp-filter-block" aria-labelledby="nf-plp-filter-cats">
              <h3 id="nf-plp-filter-cats">Categories</h3>
              <nav className="nf-plp-filter-cats" aria-label="Product categories">
                {cats.length === 0 ? (
                  <p className="nf-plp-filter-empty">{loading ? 'Loading categories…' : 'No categories found.'}</p>
                ) : (
                  cats.map((cat) => {
                    const on = cat.id === id
                    return (
                      <Link
                        key={cat.id}
                        to={`/category?id=${cat.id}`}
                        className={`nf-plp-filter-link${on ? ' is-active' : ''}`}
                        aria-current={on ? 'page' : undefined}
                        onClick={() => setFilterOpen(false)}
                      >
                        <span>{cat.name}</span>
                        {on ? <LuCheck size={16} aria-hidden /> : null}
                      </Link>
                    )
                  })
                )}
              </nav>
            </section>
          </div>
        </aside>

        {filterOpen ? (
          <button
            type="button"
            className="nf-plp-filter-backdrop"
            aria-label="Close filters"
            onClick={() => setFilterOpen(false)}
          />
        ) : null}

        <div className="nf-plp-main">
          <div className="nf-cat-banner-title">
            <p>Shop</p>
            <h1>{current?.name || (loading ? 'Loading' : 'Category')}</h1>
          </div>
          <div className="nf-plp-head">
            <div className="nf-plp-head-left">
              <button
                type="button"
                className="nf-plp-filter-btn"
                aria-expanded={filterOpen}
                aria-controls="nf-plp-filter-panel"
                onClick={() => setFilterOpen((open) => !open)}
              >
                <LuLayoutList size={18} strokeWidth={1.75} aria-hidden />
                <span>Filters</span>
              </button>
              <p className="nf-plp-count">{countLabel}</p>
            </div>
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
            <p className="m-0">
              {items.length > 0
                ? 'No products match the selected price filter.'
                : 'No products in this category yet.'}
            </p>
          ) : (
            <div className="nf-plp-grid">
              {shown.map((item) => <ProductListingCard key={item.id} item={item} />)}
            </div>
          )}
        </div>
      </div>
      <FooterOne />
      <ScrollToTop />
    </div>
  )
}
