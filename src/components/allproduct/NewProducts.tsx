'use client'

import { useCallback, useEffect, useState } from 'react'
import { API_BASE_URL } from '@/lib/env'
import ProductListingCard, { type ListingCardItem } from '@/components/product/listing-card'

const API_URL = `${API_BASE_URL}/api/products`

type ApiProduct = Record<string, unknown>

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

function toListing(row: ApiProduct): ListingCardItem | null {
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
  const images = Array.isArray(row.images) ? row.images.map((item) => plain(item)).filter(Boolean) : []
  const image = images[0] || plain(row.image_url || row.image)
  const rating = money(row.average_rating ?? row.rating)
  const reviews = Math.max(0, Math.round(money(row.total_reviews)))

  return {
    id,
    name,
    price,
    mrp,
    discount: discount && discount > 0 ? discount : null,
    image,
    weight: packLabel(plain(row.details), name, row.variants),
    features: featuresFrom(plain(row.features || row.details)),
    rating: rating > 0 ? rating : null,
    reviews: reviews > 0 ? reviews : null,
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
  return <div className="min-h-[360px] animate-pulse rounded-[18px] border border-[#E6E2DA] bg-[#E9E5DD]" aria-hidden="true" />
}

export default function NewProducts() {
  const [items, setItems] = useState<ListingCardItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const fetchProducts = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const list = (await fetchProductList()).map(toListing).filter((item): item is ListingCardItem => item !== null)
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
              : items.map((item, index) => <ProductListingCard key={item.id} item={item} eager={index < 4} />)}
          </div>
        )}
      </div>
    </section>
  )
}
