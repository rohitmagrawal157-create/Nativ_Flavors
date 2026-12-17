'use client'

/**
 * ProductDetails.tsx
 * ══════════════════════════════════════════════════════════════════════
 *  Desktop layout/code is unchanged.
 *
 *  MOBILE-ONLY UPDATE (this version):
 *   - Customer Reviews: header stacks, CTA full-width, review form stacks,
 *     review cards become a swipeable snap carousel (<768px)
 *   - Related Products: swipeable snap scroller with compact card text (<768px)
 *   - All mobile CSS lives in MOBILE_REVIEWS_RELATED_CSS inside a
 *     @media (max-width: 767px) block, so desktop is never affected.
 *   - Review form uses `md:` Tailwind prefixes so the desktop row layout
 *     (>=768px) stays exactly as before.
 *
 *  EARLIER FIX: extractCategory() prevents "[object Object]" in the UI.
 * ══════════════════════════════════════════════════════════════════════
 */

import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams }           from '@/lib/router';
import AOS                                  from 'aos';
import { FourSquare }                       from 'react-loading-indicators';
import {
  LuPencilLine, LuShare2, LuStar, LuPackage, LuTruck, LuShieldCheck,
  LuHeadset, LuSprout, LuClipboardCheck, LuZoomIn, LuZoomOut, LuX, LuChevronLeft, LuChevronRight, LuChevronDown,
} from 'react-icons/lu';
import { FaWhatsapp } from 'react-icons/fa';

import NavbarOne   from '../../components/navbar/navbar-one';
import FooterOne   from '../../components/footer/footer-one';
import ScrollToTop from '../../components/scroll-to-top';
import { ProductHeader }  from '../../components/product-details/ProductHeader';
import { ProductGallery } from '../../components/product-details/ProductGallery';
import { ProductActions } from '../../components/product-details/ProductActions';
import { ProductInfo }    from '../../components/product-details/ProductInfo';
import { StarRating }     from '../../components/product-details/StarRating';
import { Toast }          from '../../components/common/Toast';

import { productList }                           from '../../data/data';
import {
  getProductById,
  getProductDetailsById,
  getProducts,
}                                                from '../../api/products';
import type { Product }                          from '../../api/products';
import { getReviewsByProduct, addReview as addReviewApi, deleteReview as deleteReviewApi } from '../../api/reviews';
import { addToCart }                             from '../../api/cart.api';
import { isWishlisted as checkWishlisted, toggleWishlist } from '../../api/wishlist.api';

import type { ProductDetails as ProductDetailsType, MediaItem, Review } from '../../types/product';
import {
  extractImages,
  extractVariants,
  useToast,
} from '../../utils/product.utils';
import LayoutOne from '../../components/product/layout-one';

// ── Constants ─────────────────────────────────────────────────────────────────
const BRAND_GRADIENT = 'linear-gradient(135deg,#1E3328 0%,#2F4A3A 55%,#4E6B58 100%)';
const BRAND_SOLID    = '#2F4A3A';
const WHATSAPP_NUMBER = '919766978839';
const STOCK_QTY_FALLBACK = 7;
const AVATAR_COLORS      = ['#2F4A3A', '#CC972A', '#537A38'];

// ── Mobile-only styles for Customer Reviews + Related Products ────────────────
// Everything is inside @media (max-width: 767px) → desktop CSS is untouched.
const MOBILE_REVIEWS_RELATED_CSS = `
@media (max-width: 767px) {

  /* ───────── Customer Reviews ───────── */
  #customer-reviews { max-width: 100%; overflow: hidden; }

  #customer-reviews .nf-pd-section-head,
  #customer-reviews .nf-pd-section-head-center {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    text-align: center;
  }
  #customer-reviews .nf-pd-section-head h3 {
    font-size: clamp(22px, 6vw, 26px);
    line-height: 1.25;
  }
  #customer-reviews .nf-pd-section-meta,
  #customer-reviews .nf-pd-section-meta-center {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 6px 8px;
    font-size: 13px;
  }
  #customer-reviews .nf-pd-section-cta {
    width: 100%;
    max-width: 340px;
    min-height: 44px;
    justify-content: center;
    margin-inline: auto;
  }

  /* Review cards → swipeable snap carousel */
  #customer-reviews .nf-pd-review-grid {
    display: flex !important;
    grid-template-columns: none !important;
    gap: 12px !important;
    overflow-x: auto;
    overflow-y: hidden;
    scroll-snap-type: x mandatory;
    -webkit-overflow-scrolling: touch;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
    padding: 4px 2px 14px;
    margin-inline: -2px;
  }
  #customer-reviews .nf-pd-review-grid::-webkit-scrollbar { display: none; }
  #customer-reviews .nf-pd-review-grid > * {
    flex: 0 0 86%;
    min-width: 0;
    max-width: 86%;
    scroll-snap-align: start;
    text-align: left;
  }
  #customer-reviews .nf-pd-review-grid p,
  #customer-reviews .nf-pd-review-grid div {
    overflow-wrap: anywhere;
    word-break: break-word;
  }

  /* ───────── Related Products ───────── */
  section[aria-label="Related products"] {
    max-width: 100%;
    overflow: hidden;
    padding-bottom: 88px; /* keeps cards clear of floating WhatsApp / call buttons */
  }
  section[aria-label="Related products"] .nf-pd-section-head h3 {
    font-size: clamp(20px, 5.5vw, 24px);
    line-height: 1.25;
  }
  section[aria-label="Related products"] .nf-pd-section-meta {
    font-size: 13px;
  }

  /* Horizontal swipe scroller with snap */
  .nf-pd-related-grid {
    display: flex !important;
    grid-template-columns: none !important;
    flex-wrap: nowrap !important;
    gap: 12px !important;
    width: 100%;
    overflow-x: auto;
    overflow-y: hidden;
    scroll-snap-type: x mandatory;
    scroll-padding-inline: 2px;
    -webkit-overflow-scrolling: touch;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
    padding: 4px 2px 14px;
    margin-inline: -2px;
  }
  .nf-pd-related-grid::-webkit-scrollbar { display: none; }

  /* Each product card: ~1.4 cards visible so users see it scrolls */
  .nf-pd-related-grid > * {
    flex: 0 0 68% !important;
    max-width: 68% !important;
    min-width: 0 !important;
    width: auto !important;
    scroll-snap-align: start;
    scroll-snap-stop: always;
    box-sizing: border-box;
  }

  /* Images: same square box for every card, never cropped or overflowing */
  .nf-pd-related-grid img {
    display: block;
    width: 100% !important;
    max-width: 100%;
    height: auto !important;
    aspect-ratio: 1 / 1;
    object-fit: contain;
  }

  /* Product name: smaller, wraps to 2 lines instead of "Real Tomato…" */
  .nf-pd-related-grid > * h1,
  .nf-pd-related-grid > * h2,
  .nf-pd-related-grid > * h3,
  .nf-pd-related-grid > * h4,
  .nf-pd-related-grid > * h5,
  .nf-pd-related-grid > * h6,
  .nf-pd-related-grid > * [class*="title"],
  .nf-pd-related-grid > * [class*="name"] {
    font-size: 17px !important;
    line-height: 1.3 !important;
    white-space: normal !important;
    display: -webkit-box !important;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    text-overflow: ellipsis;
    padding-inline: 6px !important;
    margin-inline: 0 !important;
    text-align: center;
    overflow-wrap: anywhere;
  }

  /* Price + discount pill */
  .nf-pd-related-grid > * [class*="price"] {
    font-size: 19px !important;
    line-height: 1.2 !important;
    white-space: nowrap;
  }
  .nf-pd-related-grid > * [class*="discount"],
  .nf-pd-related-grid > * [class*="badge"] {
    font-size: 11px !important;
    padding: 4px 10px !important;
  }

  /* SALE badge + wishlist heart: smaller so they don't cover the image */
  .nf-pd-related-grid > * [class*="sale"],
  .nf-pd-related-grid > * [class*="tag"] {
    font-size: 11px !important;
    padding: 4px 10px !important;
  }

  /* Add to cart: single line, full card width */
  .nf-pd-related-grid > * button,
  .nf-pd-related-grid > * a[class*="cart"] {
    font-size: 12px !important;
    letter-spacing: 0.04em !important;
    line-height: 1.2 !important;
    white-space: nowrap !important;
    min-height: 44px;
  }
  .nf-pd-related-grid > * [class*="cart"] {
    width: calc(100% - 24px) !important;
    max-width: 100%;
    margin-inline: auto !important;
    padding: 12px 8px !important;
    justify-content: center;
    text-align: center;
  }

  .nf-pd-related-skeleton {
    flex: 0 0 68%;
    min-height: 300px;
    border-radius: 18px;
  }
}

/* Very small phones */
@media (max-width: 360px) {
  #customer-reviews .nf-pd-review-grid > * { flex-basis: 92%; max-width: 92%; }
  .nf-pd-related-grid > * { flex-basis: 76% !important; max-width: 76% !important; }
}

/* Respect reduced-motion on the review carousel */
@media (prefers-reduced-motion: reduce) {
  #customer-reviews .nf-pd-review-grid { scroll-behavior: auto; }
}
`

const STATIC_REVIEWS: Review[] = [
  {
    id: -101,
    name: 'Meera Joshi',
    rating: 5,
    date: 'November 2025',
    title: 'True homemade taste',
    body: 'The aroma feels like a farm kitchen. Texture is rich, clean, and exactly what we look for in everyday cooking.',
    verified: true,
  },
  {
    id: -102,
    name: 'Arjun Patel',
    rating: 5,
    date: 'October 2025',
    title: 'Fresh and trustworthy',
    body: 'Packaging was neat and the flavour stayed consistent till the last spoon. Feels sourced from a real farm environment.',
    verified: true,
  },
  {
    id: -103,
    name: 'Kavya Nair',
    rating: 4,
    date: 'September 2025',
    title: 'Family favourite now',
    body: 'We switched from supermarket jars and noticed the difference immediately. Mild, natural, and great in dal and sweets.',
    verified: true,
  },
]

const PRODUCT_FAQS = [
  {
    q: 'Where do Native Flavours products come from?',
    a: 'Our jars are prepared with farm-linked sourcing and traditional kitchen methods. We work around freely grazing milk, seasonal produce, and small-batch practices so the taste stays close to organic homemade traditions — not factory-style shortcuts.',
  },
  {
    q: 'How should I store this product after opening?',
    a: 'Keep the jar in a cool, dry place away from direct sunlight and steam. Always use a clean, dry spoon, wipe the rim if needed, and close the lid tightly. Refrigeration is usually not required for ghee and most spreads, unless your kitchen is very warm.',
  },
  {
    q: 'Do you ship across India, and when is shipping free?',
    a: 'Yes, we ship pan-India with careful packing to protect glass jars. Free shipping applies on orders above ₹499. Delivery timelines vary by city; most orders move within a few business days after confirmation.',
  },
  {
    q: 'How can I track my order or get quick support?',
    a: 'Use WhatsApp Chat or Call Support from any page. Share your order details and our team can help with status updates, address changes, bulk buying, and product guidance. We aim to keep support simple and human.',
  },
  {
    q: 'Are your recipes traditional and additive-light?',
    a: 'Yes. We follow homemade-style recipes with clear ingredient lists. Many products are made without unnecessary fillers so the natural character of milk, nuts, grains, or spices remains front and centre.',
  },
  {
    q: 'Can I buy in bulk for family or business use?',
    a: 'Absolutely. Use the “Want to buy in bulk? Chat with us” option on the product page. Tell us the product, quantity, and city — we will guide you on pack sizes, pricing, and dispatch.',
  },
  {
    q: 'What if my jar arrives damaged?',
    a: 'Take a clear photo of the package and product, then contact us on WhatsApp or Call Support with your order details. We will review the issue quickly and arrange the right next step so you are not left with a damaged jar.',
  },
] as const;

const productImages = {
  p1: 'https://placehold.co/600x400?text=Product+1',
  p2: 'https://placehold.co/600x400?text=Product+2',
  p3: 'https://placehold.co/600x400?text=Product+3',
  p4: 'https://placehold.co/600x400?text=Product+4',
};

// ── Robust category extractor ─────────────────────────────────────────────────
//
// Handles ALL shapes the API + normalisers produce — never returns [object Object]:
//   product.category = "Portrait Frames"          (plain string)
//   product.category = { id: 11, name: "..." }    (object from getProductDetailsById)
//   product.category = { id: 0,  name: null }     (broken → uses tag fallback)
//   product.category = undefined                  (missing → uses tag)

function extractCategory(product: any): { categoryId?: number; categoryName?: string } {
  if (!product) return {}

  const raw = product.category
  let name: string | undefined
  let id:   number | undefined

  if (raw !== null && raw !== undefined) {
    if (typeof raw === 'object') {
      // Object shape: { id, name } — extract .name as plain string
      const objName =
        raw.name           ??
        raw.category_name  ??
        raw.title          ??
        null
      name = objName ? String(objName).trim() : undefined

      // Only use id as a real category id if it's not the product's own id
      const objId = Number(raw.id ?? 0)
      if (objId > 0 && objId !== product.id) {
        id = objId
      }
    } else if (typeof raw === 'string' && raw.trim() && raw !== '[object Object]') {
      name = raw.trim()
    }
  }

  // Fallback: use product.tag as category name
  if (!name) {
    const tag = product.tag
    if (tag && typeof tag === 'string' && tag.trim() && tag !== '[object Object]') {
      name = tag.trim()
    }
  }

  // Final guard — never leak "[object Object]" into UI
  if (name === '[object Object]') name = undefined

  return { categoryId: id ?? undefined, categoryName: name ?? undefined }
}

// ── LayoutOne item shape ───────────────────────────────────────────────────────
interface LayoutOneItem {
  id: number; image: string; tag: string; price: string; name: string
  rating?: number; originalPrice?: string; discount?: number
}

function toLayoutOneItem(p: Product): LayoutOneItem {
  return {
    id:            p.id,
    name:          p.name          ?? '',
    image:         p.image         ?? '',
    tag:           p.tag           ?? '',
    price:         p.price         ?? '₹0',
    rating:        p.rating,
    originalPrice: p.originalPrice,
    discount:      p.discount,
  }
}

// ── ReviewForm ────────────────────────────────────────────────────────────────
// Mobile: fields stack vertically (full width). md+ (>=768px): identical to the
// original desktop row layout (name 1/3, rating 1/6, title flex-1).
interface ReviewFormProps { onSubmit: (data: any) => Promise<void>; isSubmitting: boolean }

const ReviewForm: React.FC<ReviewFormProps> = ({ onSubmit, isSubmitting }) => {
  const [form, setForm] = useState({ name: '', rating: 5, title: '', body: '' })
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.body || !form.rating) return
    await onSubmit(form)
    setForm({ name: '', rating: 5, title: '', body: '' })
  }
  return (
    <form onSubmit={handleSubmit} className="mb-6 bg-white p-4 rounded-xl border border-gray-200 w-full max-w-full">
      <div className="flex flex-col gap-3 mb-3 md:flex-row">
        <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Your name" className="border border-gray-200 px-3 py-2 rounded w-full min-w-0 md:w-1/3" />
        <select value={String(form.rating)} onChange={e => setForm(f => ({ ...f, rating: Number(e.target.value) }))} className="border border-gray-200 px-3 py-2 rounded w-full min-w-0 md:w-1/6">
          {[5,4,3,2,1].map(n => <option key={n} value={n}>{n} star</option>)}
        </select>
        <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Title (optional)" className="border border-gray-200 px-3 py-2 rounded w-full min-w-0 md:flex-1" />
      </div>
      <textarea value={form.body} onChange={e => setForm(f => ({ ...f, body: e.target.value }))} placeholder="Write your review" className="w-full border border-gray-200 px-3 py-2 rounded mb-3" rows={4} />
      <button type="submit" disabled={isSubmitting} className="w-full md:w-auto px-4 py-3 md:py-2 rounded text-white disabled:opacity-50" style={{ background: BRAND_GRADIENT }}>
        {isSubmitting ? 'Posting...' : 'Post Review'}
      </button>
    </form>
  )
}

// ── ReviewCard ────────────────────────────────────────────────────────────────
interface ReviewCardProps { review: Review; index: number; isAuthenticated: boolean; onDelete?: (id: number) => void }

const ReviewCard: React.FC<ReviewCardProps> = ({ review, index, isAuthenticated, onDelete }) => (
  <div className="bg-white rounded-xl p-5 flex flex-col gap-3 border border-gray-200 shadow-sm min-w-0">
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white flex-shrink-0" style={{ background: AVATAR_COLORS[index % AVATAR_COLORS.length] }}>
        {String(review.name ?? '?').trim().slice(0, 2).toUpperCase()}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-base font-bold">{review.name ?? 'Customer'}</div>
        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
          <StarRating rating={Number(review.rating) || 0} size={14} />
          {review.verified && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded border border-green-200 bg-green-50 text-green-700">✓ Verified</span>}
        </div>
      </div>
    </div>
    <div>
      <div className="text-base font-bold mb-1">{review.title}</div>
      <p className="text-sm text-gray-600 leading-relaxed">{review.body}</p>
    </div>
    {/* <div className="border-t border-gray-100 pt-2.5 flex items-center gap-1.5">
      <span className="text-xs text-gray-400">Helpful?</span>
      <button className="text-xs text-gray-500 border border-gray-200 rounded px-2 py-0.5 hover:bg-gray-50">👍 Yes</button>
      <button className="text-xs text-gray-500 border border-gray-200 rounded px-2 py-0.5 hover:bg-gray-50">👎 No</button>
      {isAuthenticated && onDelete && (
        <button onClick={() => onDelete(review.id)} className="ml-auto text-xs text-red-600 border border-red-100 rounded px-2 py-0.5 hover:bg-red-50">Delete</button>
      )}
    </div> */}
  </div>
)

// ── CustomerReviews ───────────────────────────────────────────────────────────
interface CustomerReviewsProps { productId: number; reviews: Review[]; onReviewAdded: (r: Review) => void; onReviewDeleted: (id: number) => void }

const CustomerReviews: React.FC<CustomerReviewsProps> = ({ productId, reviews, onReviewAdded, onReviewDeleted }) => {
  const [showForm, setShowForm]     = useState(false)
  const [isSubmitting, setSubmit]   = useState(false)
  const isAuthenticated = Boolean(typeof window !== 'undefined' && window.localStorage.getItem('access_token'))
  const displayReviews = [...reviews, ...STATIC_REVIEWS]
  const count = displayReviews.length
  const average = Math.round(
    (displayReviews.reduce((sum, review) => sum + (Number(review.rating) || 0), 0) / count) * 10,
  ) / 10

  const handleAddReview = async (formData: any) => {
    setSubmit(true)
    try {
      const created = await addReviewApi({ product_id: productId, rating: Number(formData.rating) || 5, title: formData.title, body: formData.body, name: formData.name })
      if (created) { onReviewAdded(created as any); setShowForm(false) }
    } catch (err) { console.warn('Failed to add review', err) }
    finally { setSubmit(false) }
  }

  const handleDeleteReview = async (id: number) => {
    if (id < 0) return
    try { const ok = await deleteReviewApi(id); if (ok) onReviewDeleted(id) }
    catch (err) { console.warn('Failed to delete review', err) }
  }

  return (
    <section id="customer-reviews" className="nf-pd-section nf-pd-section-center" aria-label="Customer reviews">
      <div className="nf-pd-section-head nf-pd-section-head-center">
        <div>
          <p className="nf-pd-section-kicker">What customers say</p>
          <h3>Customer Reviews</h3>
          <div className="nf-pd-section-meta nf-pd-section-meta-center">
            <StarRating rating={average} size={18} />
            <span>{average.toFixed(1)} out of 5 · {count} reviews</span>
          </div>
        </div>
        <button type="button" className="nf-pd-section-cta" onClick={() => setShowForm((value) => !value)}>
          <LuPencilLine size={16} aria-hidden />
          {showForm ? 'Cancel' : 'Write a Review'}
        </button>
      </div>
      {showForm ? <ReviewForm onSubmit={handleAddReview} isSubmitting={isSubmitting} /> : null}
      <div className="nf-pd-review-grid">
        {displayReviews.map((review, idx) => (
          <ReviewCard
            key={`${review.id}-${idx}`}
            review={review}
            index={idx}
            isAuthenticated={isAuthenticated && review.id > 0}
            onDelete={review.id > 0 ? handleDeleteReview : undefined}
          />
        ))}
      </div>
    </section>
  )
}

function ProductFaqs() {
  const [open, setOpen] = useState(0)

  return (
    <section className="nf-pd-section nf-pd-faq-section nf-pd-section-center" aria-label="Frequently asked questions">
      <div className="nf-pd-section-head nf-pd-section-head-center">
        <div>
          <p className="nf-pd-section-kicker">Need help before you buy</p>
          <h3>Frequently Asked Questions</h3>
          <p className="nf-pd-section-meta nf-pd-section-meta-center">
            Detailed answers on farm sourcing, storage, shipping, bulk orders, and support.
          </p>
        </div>
      </div>
      <div className="nf-pd-faq-list">
        {PRODUCT_FAQS.map((item, index) => {
          const isOpen = open === index
          return (
            <div key={item.q} className={`nf-pd-faq${isOpen ? ' is-open' : ''}`}>
              <button
                type="button"
                className="nf-pd-faq-q"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? -1 : index)}
              >
                <span className="nf-pd-faq-index">{String(index + 1).padStart(2, '0')}</span>
                <span className="nf-pd-faq-label">{item.q}</span>
                <LuChevronDown size={20} strokeWidth={1.75} aria-hidden />
              </button>
              {isOpen ? <p className="nf-pd-faq-a">{item.a}</p> : null}
            </div>
          )
        })}
      </div>
    </section>
  )
}

// ── ShippingBox ───────────────────────────────────────────────────────────────
interface ShippingBoxProps { stockQty: number }
const ShippingBox: React.FC<ShippingBoxProps> = ({ stockQty }) => {
  const today = new Date()
  const d15 = new Date(today); d15.setDate(today.getDate() + 15)
  const d16 = new Date(today); d16.setDate(today.getDate() + 16)
  const fmt = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden mt-5">
      <div className="flex items-start gap-3 px-4 py-3 border-b border-gray-100 bg-green-50">
        <LuTruck size={18} className="text-green-600 mt-0.5 flex-shrink-0" />
        <div>
          <p className="text-sm font-bold text-gray-800">Estimated Delivery: <span className="text-green-700">{fmt(d15)} – {fmt(d16)}</span></p>
          <p className="text-xs text-gray-500 mt-0.5">15–16 business days from order placement</p>
        </div>
      </div>
      <div className="flex items-start gap-3 px-4 py-3 border-b border-gray-100">
        <LuPackage size={18} className="text-[#2F4A3A] mt-0.5 flex-shrink-0" />
        <div>
          <p className="text-sm font-bold text-gray-800">Safe Packaging</p>
          <p className="text-xs text-gray-500 mt-0.5">Every order is carefully packed to prevent damage in transit</p>
        </div>
      </div>
      <div className="flex items-start gap-3 px-4 py-3">
        <LuShieldCheck size={18} className="text-[#E8314A] mt-0.5 flex-shrink-0" />
        <div>
          <p className="text-sm font-bold text-gray-800">Secure Order</p>
          <p className="text-xs text-gray-500 mt-0.5">
            {stockQty > 0 ? 'In stock and ready to ship' : 'Currently out of stock'}
          </p>
        </div>
      </div>
    </div>
  )
}

// ── RelatedProducts ───────────────────────────────────────────────────────────
interface RelatedProductsProps {
  currentProductId: number
  categoryId?:      number
  categoryName?:    string   // always a plain string (never an object)
}

const RelatedProducts: React.FC<RelatedProductsProps> = ({ currentProductId, categoryId, categoryName }) => {
  const [related,        setRelated]        = useState<LayoutOneItem[]>([])
  const [relatedLoading, setRelatedLoading] = useState(true)

  useEffect(() => {
    let alive = true
    setRelatedLoading(true)
    const load = async () => {
      try {
        const all = await getProducts()
        let apiProducts: Product[] = []
        if (categoryName && categoryName.trim()) {
          const needle  = categoryName.toLowerCase().trim()
          const exact   = all.filter(p => (p.tag ?? '').toLowerCase().trim() === needle)
          const partial = all.filter(p => (p.tag ?? '').toLowerCase().includes(needle))
          apiProducts   = exact.length > 0 ? exact : partial.length > 0 ? partial : all
        } else {
          apiProducts = all
        }
        if (alive) {
          setRelated(apiProducts.filter(p => p.id !== currentProductId).slice(0, 4).map(toLayoutOneItem))
        }
      } catch (err) {
        console.warn('[RelatedProducts] API failed — using static fallback', err)
        if (alive) {
          const fallback = (productList as any[])
            .filter((p: any) => {
              if (p.id === currentProductId) return false
              if (categoryName && p.tag) return String(p.tag).toLowerCase().includes(categoryName.toLowerCase())
              return true
            })
            .slice(0, 4)
            .map((p: any): LayoutOneItem => ({ id: p.id, name: p.name ?? '', image: p.image ?? '', tag: p.tag ?? '', price: p.price ?? '₹0', rating: p.rating, originalPrice: p.originalPrice, discount: p.discount }))
          setRelated(fallback)
        }
      } finally {
        if (alive) setRelatedLoading(false)
      }
    }
    load()
    return () => { alive = false }
  }, [currentProductId, categoryId, categoryName])

  if (relatedLoading) {
    return (
      <section className="nf-pd-section" aria-label="Related products">
        <div className="nf-pd-section-head">
          <div>
            <h3>Related Products</h3>
            <p className="nf-pd-section-meta">Finding similar products…</p>
          </div>
        </div>
        <div className="nf-pd-related-grid">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="nf-pd-related-skeleton" aria-hidden />
          ))}
        </div>
      </section>
    )
  }

  if (related.length === 0) return null

  return (
    <section className="nf-pd-section" aria-label="Related products">
      <div className="nf-pd-section-head">
        <div>
          <h3>Related Products</h3>
          <p className="nf-pd-section-meta">
            {categoryName ? `More from ${categoryName}` : 'Explore complementary options curated just for you.'}
          </p>
        </div>
      </div>
      <div className="nf-pd-related-grid">
        {related.map((item) => <LayoutOne key={item.id} item={item} />)}
      </div>
    </section>
  )
}

function plainCopy(value: unknown) {
  return String(value ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

function sizeLabel(size: string) {
  const text = size.trim()
  if (!text || /^default$/i.test(text)) return ''
  const parts = text
    .split(/\s*,\s*/)
    .map((part) => {
      const match = part.match(/^(\d+(?:\.\d+)?)\s*(ml|gm|kg|g|l)\b/i)
      if (match) {
        const unit = match[2].toLowerCase() === 'gm' ? 'g' : match[2].toLowerCase()
        return `${Number(match[1])} ${unit}`
      }
      return /[a-z]/i.test(part) ? part : ''
    })
    .filter(Boolean)
  return parts.join(' · ')
}

function rupeeAmount(value: number) {
  return '₹' + Math.round(value).toLocaleString('en-IN')
}

function bulletList(value: unknown) {
  const text = plainCopy(value)
  if (!text) return []

  const fromMarks = text
    .replace(/•/g, '\n•')
    .split(/\n|•|·/)
    .map((part) => part.replace(/^[-–]\s*/, '').trim())
    .filter((part) => part.length > 2 && !/^(check|test|todo|updated|sample|lorem|default)$/i.test(part))

  if (fromMarks.length > 1) return fromMarks

  // API sometimes sends labeled blocks with no separators:
  // "Brand: Native FlavoursProduct Name: ...Usage: ...Storage: ..."
  const fromLabels = text
    .replace(/\s*(Brand|Product Name|Product Type|Net Weight|Packaging|Sweetener|Texture|Brand Tagline|Ingredients?|Usage|Storage|Shelf Life|Benefits?)\s*:/gi, '\n$1:')
    .split('\n')
    .map((part) => part.trim())
    .filter((part) => part.length > 2 && !/^(check|test|todo|updated|sample|lorem|default)$/i.test(part))

  if (fromLabels.length > 1) return fromLabels
  return fromMarks
}

const COLOR_SWATCHES: Record<string, string> = {
  black: '#1A1A1A',
  white: '#F6F3EE',
  cream: '#F6F3EE',
  ivory: '#FFFFF0',
  beige: '#E8DCC8',
  brown: '#5A4634',
  tan: '#C4A574',
  gold: '#C7922E',
  yellow: '#C7922E',
  turmeric: '#C7922E',
  green: '#2F4A3A',
  forest: '#2F4A3A',
  olive: '#6B7C3C',
  red: '#B42318',
  maroon: '#7A1F1F',
  blue: '#2F4A6A',
  navy: '#1E3328',
  grey: '#6E736F',
  gray: '#6E736F',
  silver: '#C0C0C0',
  pink: '#D4A5A5',
  orange: '#C45C26',
}

function colorSwatch(name: string) {
  const key = name.trim().toLowerCase()
  if (COLOR_SWATCHES[key]) return COLOR_SWATCHES[key]
  const hit = Object.keys(COLOR_SWATCHES).find((tone) => key.includes(tone))
  return hit ? COLOR_SWATCHES[hit] : '#2F4A3A'
}

type InfoSection = { id: string; label: string; text?: string; points: string[]; empty?: string }

const INFO_TABS: Array<{ id: string; label: string }> = [
  { id: 'description', label: 'Description' },
  { id: 'ingredients', label: 'Ingredients' },
  { id: 'usage', label: 'Usage' },
  { id: 'benefits', label: 'Benefits' },
  { id: 'storage', label: 'Storage' },
]

function buildInfoSections(product: { description?: string; details?: string; features?: string } | null): InfoSection[] {
  const description = plainCopy(product?.description)
  const detailPoints = bulletList(product?.details)
  const featurePoints = bulletList(product?.features)

  const ingredients: string[] = []
  const usage: string[] = []
  const benefits: string[] = []
  const storage: string[] = []
  const extras: string[] = []

  const pushUnique = (list: string[], point: string) => {
    if (!list.includes(point)) list.push(point)
  }

  const sortPoint = (point: string) => {
    if (/^storage\s*:|shelf life|store\b|keep\b|cool|dry place|crystalliz|airtight|use a dry spoon|refrigerat|away from sunlight/i.test(point)) {
      pushUnique(storage, point.replace(/^storage\s*:\s*/i, ''))
      return
    }
    if (/^usage\s*:|perfect with|serve|how to|consume|daily use|substitute|with paratha|with curd|cooking|kheer|upma|recipe|spread on|drizzle|mix with|suitable for|breakfast|sandwich/i.test(point)) {
      pushUnique(usage, point.replace(/^usage\s*:\s*/i, ''))
      return
    }
    if (/^benefits?\s*:|immunity|digestion|respiratory|antioxidant|antibacterial|antifungal|health|boost|wellness|powerhouse|rich in|fiber|protein|diabetic|glycemic|nutrient|vitamin|mineral|phytonutrient|easier to digest/i.test(point)) {
      pushUnique(benefits, point.replace(/^benefits?\s*:\s*/i, ''))
      return
    }
    if (/^ingredients?\s*:|ingredient|made from|prepared in|hand-ground|spices|flour|wheat|atta|oil|sugar|jaggery|mustard|honey|lemon|mango|rose|peanut|sweetener|no preservative|no artificial|no added|no maida|glass jar|net weight|lab-tested|unfiltered|unpasteurized|unprocessed|raw &|100%|ancient|whole grain/i.test(point)) {
      pushUnique(ingredients, point.replace(/^ingredients?\s*:\s*/i, ''))
      return
    }
    pushUnique(extras, point)
  }

  detailPoints.forEach(sortPoint)
  featurePoints.forEach(sortPoint)

  // Keep description tab useful even when API only has bullets.
  if (!description && extras.length === 0 && detailPoints.length) {
    detailPoints.slice(0, 4).forEach((point) => pushUnique(extras, point))
  }

  const buckets: Record<string, { text?: string; points: string[] }> = {
    description: { text: description || undefined, points: extras },
    ingredients: { points: ingredients },
    usage: { points: usage },
    benefits: { points: benefits },
    storage: { points: storage },
  }

  return INFO_TABS.map((tab) => {
    const bucket = buckets[tab.id] || { points: [] }
    const hasContent = Boolean(bucket.text) || bucket.points.length > 0
    return {
      id: tab.id,
      label: tab.label,
      text: bucket.text,
      points: bucket.points,
      empty: hasContent ? undefined : `${tab.label} details are not listed for this product yet.`,
    }
  })
}

function DetailGallery({ images, name }: { images: string[]; name: string }) {
  const [index, setIndex] = useState(0)
  const [zoomOpen, setZoomOpen] = useState(false)
  const [scale, setScale] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const dragStart = useRef({ x: 0, y: 0, ox: 0, oy: 0 })
  const count = images.length
  const safeIndex = Math.min(index, Math.max(count - 1, 0))
  const current = images[safeIndex] || ''
  const minScale = 1
  const maxScale = 3
  const zoomLevels = [1, 1.5, 2, 2.5, 3]

  const resetLens = () => {
    setScale(1)
    setOffset({ x: 0, y: 0 })
    setDragging(false)
  }

  const openZoom = () => {
    resetLens()
    setZoomOpen(true)
  }

  const closeZoom = () => {
    setZoomOpen(false)
    resetLens()
  }

  const changeImage = (next: number | ((value: number) => number)) => {
    setIndex(next)
    resetLens()
  }

  const zoomIn = () => {
    setScale((value) => {
      const next = zoomLevels.find((level) => level > value + 0.01) || maxScale
      return Math.min(maxScale, next)
    })
  }

  const zoomOut = () => {
    setScale((value) => {
      const levels = [...zoomLevels].reverse()
      const next = levels.find((level) => level < value - 0.01) || minScale
      if (next <= 1) {
        setOffset({ x: 0, y: 0 })
        return 1
      }
      return next
    })
  }

  useEffect(() => {
    if (!zoomOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeZoom()
      if (event.key === '+' || event.key === '=') zoomIn()
      if (event.key === '-' || event.key === '_') zoomOut()
      if (event.key === 'ArrowLeft' && count > 1 && scale <= 1) changeImage((i) => (i - 1 + count) % count)
      if (event.key === 'ArrowRight' && count > 1 && scale <= 1) changeImage((i) => (i + 1) % count)
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      document.removeEventListener('keydown', onKey)
    }
  }, [zoomOpen, count, scale])

  if (!current) return <div className="nf-pd-stage" />

  return (
    <div className="nf-pd-gallery">
      <div className="nf-pd-stage">
        <button
          type="button"
          className="nf-pd-stage-btn"
          aria-label={`Zoom ${name} image ${safeIndex + 1} of ${count || 1}`}
          onClick={openZoom}
        >
          <img src={current} alt={name} />
          <span className="nf-pd-zoom-hint" aria-hidden>
            <LuZoomIn size={18} strokeWidth={1.75} />
            Zoom
          </span>
        </button>
      </div>
      {count > 1 ? (
        <div className="nf-pd-thumbs">
          <button type="button" className="nf-pd-arrow" aria-label="Previous photo" onClick={() => setIndex((i) => (i - 1 + count) % count)}>‹</button>
          <div className="nf-pd-strip">
            {images.map((url, photoIndex) => (
              <button
                key={`${url}-${photoIndex}`}
                type="button"
                className="nf-pd-thumb"
                aria-label={`Photo ${photoIndex + 1}`}
                aria-current={photoIndex === index ? 'true' : undefined}
                onClick={() => setIndex(photoIndex)}
              >
                <img src={url} alt="" />
              </button>
            ))}
          </div>
          <button type="button" className="nf-pd-arrow" aria-label="Next photo" onClick={() => setIndex((i) => (i + 1) % count)}>›</button>
        </div>
      ) : null}

      {zoomOpen ? (
        <div className="nf-pd-zoom" role="dialog" aria-modal="true" aria-label={`${name} large images`}>
          <div className="nf-pd-zoom-backdrop" onClick={closeZoom} />
          <div className="nf-pd-zoom-panel">
            <div className="nf-pd-zoom-bar">
              <p className="nf-pd-zoom-step">Image {safeIndex + 1} of {count}</p>
              <div className="nf-pd-zoom-tools">
                <button type="button" className="nf-pd-zoom-tool" aria-label="Zoom out" disabled={scale <= minScale} onClick={zoomOut}>
                  <LuZoomOut size={18} strokeWidth={1.75} aria-hidden />
                </button>
                <span className="nf-pd-zoom-level">{Math.round(scale * 100)}%</span>
                <button type="button" className="nf-pd-zoom-tool" aria-label="Zoom in" disabled={scale >= maxScale} onClick={zoomIn}>
                  <LuZoomIn size={18} strokeWidth={1.75} aria-hidden />
                </button>
                <button type="button" className="nf-pd-zoom-close" aria-label="Close zoom" onClick={closeZoom}>
                  <LuX size={22} strokeWidth={1.75} aria-hidden />
                </button>
              </div>
            </div>
            <div className={`nf-pd-zoom-view${scale > 1 ? ' is-zoomed' : ''}`}>
              {count > 1 && scale <= 1 ? (
                <button
                  type="button"
                  className="nf-pd-zoom-nav nf-pd-zoom-prev"
                  aria-label="Previous large image"
                  onClick={() => changeImage((i) => (i - 1 + count) % count)}
                >
                  <LuChevronLeft size={28} strokeWidth={1.75} aria-hidden />
                </button>
              ) : null}
              <div
                className="nf-pd-zoom-canvas"
                onPointerDown={(event) => {
                  if (scale <= 1) return
                  event.currentTarget.setPointerCapture(event.pointerId)
                  setDragging(true)
                  dragStart.current = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y }
                }}
                onPointerMove={(event) => {
                  if (!dragging || scale <= 1) return
                  const dx = event.clientX - dragStart.current.x
                  const dy = event.clientY - dragStart.current.y
                  setOffset({ x: dragStart.current.ox + dx, y: dragStart.current.oy + dy })
                }}
                onPointerUp={() => setDragging(false)}
                onPointerCancel={() => setDragging(false)}
                onDoubleClick={() => {
                  if (scale > 1) resetLens()
                  else setScale(2)
                }}
              >
                <img
                  src={current}
                  alt={`${name} large view ${safeIndex + 1}`}
                  style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})` }}
                  draggable={false}
                />
              </div>
              {count > 1 && scale <= 1 ? (
                <button
                  type="button"
                  className="nf-pd-zoom-nav nf-pd-zoom-next"
                  aria-label="Next large image"
                  onClick={() => changeImage((i) => (i + 1) % count)}
                >
                  <LuChevronRight size={28} strokeWidth={1.75} aria-hidden />
                </button>
              ) : null}
            </div>
            <div className="nf-pd-zoom-footer">
              {count > 1 ? (
                <div className="nf-pd-zoom-dots" aria-label="Image steps">
                  {images.map((url, photoIndex) => (
                    <button
                      key={`zoom-${url}-${photoIndex}`}
                      type="button"
                      className="nf-pd-zoom-dot"
                      aria-label={`Go to image ${photoIndex + 1}`}
                      aria-current={photoIndex === safeIndex ? 'true' : undefined}
                      onClick={() => changeImage(photoIndex)}
                    />
                  ))}
                </div>
              ) : <span />}
              <button
                type="button"
                className="nf-pd-zoom-cta"
                aria-label={scale > 1 ? 'Reset zoom' : 'Zoom image'}
                onClick={() => (scale > 1 ? resetLens() : zoomIn())}
              >
                {scale > 1 ? <LuZoomOut size={16} strokeWidth={1.75} aria-hidden /> : <LuZoomIn size={16} strokeWidth={1.75} aria-hidden />}
                {scale > 1 ? 'Reset' : 'Zoom'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function ProductDetails() {
  const { id }   = useParams<{ id: string }>()
  const parsedId = parseInt(id ?? '0', 10)

  const [product,          setProduct]          = useState<ProductDetailsType | null>(null)
  const [loading,          setLoading]          = useState(true)
  const [quantity,         setQuantity]         = useState(1)
  const [isAdding,         setIsAdding]         = useState(false)
  const [wishlistLoading,  setWishlistLoading]  = useState(false)
  const [isWishlisted,     setIsWishlisted]     = useState(false)
  const [variantIndex,     setVariantIndex]     = useState(0)
  const [colorName,        setColorName]        = useState('')
  const [infoTab,          setInfoTab]          = useState('description')
  const [reviews,          setReviews]          = useState<Review[]>([])
  const [reviewsLoading,   setReviewsLoading]   = useState(true)

  const { toast, show: showToast, dismiss: dismissToast } = useToast()
  const fallbackProduct = productList.find((item: any) => item.id === parsedId)

  const listedStock        = product?.variants?.map((variant) => variant.stock).find((stock) => stock != null) ?? null
  const outOfStock         = listedStock === 0
  const maxQty             = listedStock && listedStock > 0 ? listedStock : 10
  const productName        = product?.name ?? 'Product'
  const price              = product?.price ?? 0
  const originalPrice      = product?.originalPrice
  const discountPercentage = product?.discountPercentage ?? 0
  const images             = extractImages(product)
  const variants           = extractVariants(product)
  const offers = (product?.variants ?? [])
    .map((variant) => {
      const label = sizeLabel((variant.sizes ?? []).join(', '))
      const colors = (variant.colors ?? [])
        .map((tone) => String(tone).trim())
        .filter((tone) => tone && !/^default$/i.test(tone))
      const variantPrice = variant.price && variant.price > 0 ? variant.price : price
      const variantMrp = variant.originalPrice && variant.originalPrice > variantPrice ? variant.originalPrice : null
      return {
        id: variant.variantId,
        label: label || (colors.length ? colors.join(' · ') : ''),
        colors,
        price: variantPrice,
        mrp: variantMrp,
        photos: (variant.images ?? []).filter(Boolean),
      }
    })
    .filter((offer) => offer.label || offer.colors.length)
  const colorOptions = [...new Set(offers.flatMap((offer) => offer.colors))]
  const coloredOffers = colorName
    ? offers.filter((offer) => offer.colors.some((tone) => tone.toLowerCase() === colorName.toLowerCase()))
    : offers
  const visibleOffers = coloredOffers.length ? coloredOffers : offers
  const selected = visibleOffers[Math.min(variantIndex, Math.max(visibleOffers.length - 1, 0))] ?? visibleOffers[0] ?? offers[0]
  const salePrice = selected?.price || price
  const saleMrp = selected?.mrp ?? (originalPrice && originalPrice > salePrice ? originalPrice : null)
  const saleOff = saleMrp && salePrice > 0 && saleMrp > salePrice
    ? Math.round(((saleMrp - salePrice) / saleMrp) * 100)
    : (discountPercentage > 0 ? Math.round(discountPercentage) : 0)
  const gallery = (selected?.photos?.length ? selected.photos : images).filter(Boolean)
  const about = plainCopy(product?.description)
  const lede = about.split(/(?<=\.)\s+/)[0] || ''
  const points = bulletList(product?.features).slice(0, 6)
  const infoSections = buildInfoSections(product)
  const activeInfo = infoSections.find((section) => section.id === infoTab) || infoSections[0]

  // Always returns plain strings, never objects
  const { categoryId, categoryName } = extractCategory(product)

  const mediaItems: MediaItem[] =
    images.length > 0
      ? images.map((url, idx) => ({ type: 'image' as const, url, thumbnail: url, alt: `${productName} view ${idx + 1}` }))
      : [
          { type: 'image' as const, url: productImages.p1, thumbnail: productImages.p1, alt: 'Product 1' },
          { type: 'image' as const, url: productImages.p2, thumbnail: productImages.p2, alt: 'Product 2' },
          { type: 'image' as const, url: productImages.p3, thumbnail: productImages.p3, alt: 'Product 3' },
          { type: 'image' as const, url: productImages.p4, thumbnail: productImages.p4, alt: 'Product 4' },
        ]

  // Load product
  useEffect(() => {
    AOS.init({ once: true, duration: 600 })
    let alive = true
    if (!Number.isFinite(parsedId) || parsedId <= 0) return
    setLoading(true)
    setVariantIndex(0)
    setColorName('')
    setInfoTab('description')

    ;(async () => {
      try {
        // Attempt 1: detailed endpoint
        const details = await getProductDetailsById(parsedId)
        if (alive && details && (details.name || details.price)) {
          setProduct(details as any)
          return
        }

        // Attempt 2: list endpoint + normalise
        const basicProduct = await getProductById(parsedId)
        if (alive && basicProduct) {
          const priceNum = parseFloat(String((basicProduct as any).price ?? '0').replace(/[^0-9.]/g, ''))
          const origNum  = (basicProduct as any).originalPrice ? parseFloat(String((basicProduct as any).originalPrice).replace(/[^0-9.]/g, '')) : undefined
          const tag      = (basicProduct as any).tag

          // category is a PLAIN STRING, not { id: 0, name: string }
          const normalised: any = {
            id:                 basicProduct.id,
            name:               basicProduct.name,
            description:        (basicProduct as any).description ?? undefined,
            details:            (basicProduct as any).details    ?? undefined,
            features:           (basicProduct as any).features   ?? undefined,
            price:              priceNum,
            originalPrice:      origNum,
            discountPercentage: (basicProduct as any).discount   ?? undefined,
            category:           tag ? String(tag) : undefined,
            images:             basicProduct.image ? [basicProduct.image] : [],
            variants:           (basicProduct as any).variants ?? [],
            tag:                tag,
          }
          setProduct(normalised)
          return
        }

        // Attempt 3: static fallback
        if (alive && fallbackProduct) {
          const fb      = fallbackProduct as any
          const fbPrice = parseFloat(String(fb.price ?? '0').replace(/[^0-9.]/g, ''))
          setProduct({
            id: fb.id, name: fb.name ?? 'Product',
            price: fbPrice, images: fb.image ? [fb.image] : [],
            variants: [],
            category: fb.tag ? String(fb.tag) : undefined,
            tag: fb.tag,
          } as any)
        }
      } catch (err) {
        console.error('[ProductDetails] All fetch attempts failed:', err)
        if (alive && fallbackProduct) setProduct(fallbackProduct as any)
      } finally {
        if (alive) setLoading(false)
      }
    })()

    return () => { alive = false }
  }, [parsedId])

  // Load wishlist
  useEffect(() => {
    if (!Number.isFinite(parsedId) || parsedId <= 0) return
    let alive = true
    ;(async () => {
      try { const w = await checkWishlisted(parsedId); if (alive) setIsWishlisted(w) } catch {}
    })()
    return () => { alive = false }
  }, [parsedId])

  // Load reviews
  useEffect(() => {
    if (!Number.isFinite(parsedId) || parsedId <= 0) return
    let alive = true
    ;(async () => {
      setReviewsLoading(true)
      try { const rv = await getReviewsByProduct(parsedId); if (alive && Array.isArray(rv) && rv.length > 0) setReviews(rv as any) }
      catch {} finally { if (alive) setReviewsLoading(false) }
    })()
    return () => { alive = false }
  }, [parsedId])

  useEffect(() => {
    document.body.style.overflowX = 'hidden'
    return () => { document.body.style.overflowX = '' }
  }, [])

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleWishlistToggle = useCallback(async () => {
    if (wishlistLoading) return
    setWishlistLoading(true)
    try {
      const result    = await toggleWishlist(parsedId)
      const nextState = result.productIds.includes(parsedId)
      setIsWishlisted(nextState)
      showToast({ type: 'success', message: nextState ? 'Added to wishlist' : 'Removed from wishlist', duration: 2000 })
    } catch (err: any) {
      showToast({ type: 'error', message: err?.message ?? 'Failed to update wishlist', duration: 2000 })
    } finally {
      setWishlistLoading(false)
    }
  }, [parsedId, wishlistLoading, showToast])

  const handleAddToCart = useCallback(async () => {
    if (outOfStock || isAdding || !Number.isFinite(parsedId)) return
    const token = window.localStorage.getItem('access_token')
    if (!token) {
      showToast({ type: 'warning', message: 'Please sign in to add items to cart', duration: 3000 })
      window.location.href = `/login?returnUrl=${encodeURIComponent(window.location.href)}`
      return
    }
    const variantId = Number((offers[variantIndex] ?? offers[0])?.id ?? 0) || 0
    setIsAdding(true)
    try {
      await addToCart(parsedId, quantity, variantId || undefined)
      showToast({ type: 'success', message: `Added ${quantity} item(s) to cart`, duration: 2000 })
      window.dispatchEvent(new Event('cart:changed'))
    } catch (err: any) {
      showToast({ type: 'error', message: err?.message ?? 'Failed to add to cart', duration: 3000 })
    } finally {
      setIsAdding(false)
    }
  }, [parsedId, offers, variantIndex, quantity, outOfStock, isAdding, showToast])

  const handleReviewScroll = useCallback(() => {
    document.getElementById('customer-reviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  // ── Loading ───────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <>
        <NavbarOne />
        <div className="s-py-50">
          <div className="container-fluid">
            <div className="max-w-[1720px] mx-auto flex items-center justify-center min-h-[400px]">
              <FourSquare color={BRAND_SOLID} size="large" />
            </div>
          </div>
        </div>
        <FooterOne />
        <ScrollToTop />
      </>
    )
  }

  return (
    <>
      <NavbarOne />

      {/* Mobile-only responsive styles for Customer Reviews + Related Products */}
      <style>{MOBILE_REVIEWS_RELATED_CSS}</style>

      {toast && <Toast type={toast.type} message={toast.message} onClose={dismissToast} duration={toast.duration} />}

      <nav className="nf-pd-crumb" aria-label="Breadcrumb">
        <ol className="nf-pd-crumb-list">
          <li><a href="/">Home</a></li>
          <li aria-hidden="true">/</li>
          <li><a href="/">Shop</a></li>
          {categoryName && typeof categoryName === 'string' && categoryName.trim() ? (
            <>
              <li aria-hidden="true">/</li>
              <li>{categoryName}</li>
            </>
          ) : null}
          <li aria-hidden="true">/</li>
          <li className="nf-pd-crumb-current" aria-current="page">{productName}</li>
        </ol>
      </nav>

      <div className="nf-pd-wrap">
        <div className="nf-pd">
          <DetailGallery key={`${parsedId}-${selected?.id ?? 0}`} images={gallery} name={productName} />

          <div className="nf-pd-copy">
            <div className="nf-pd-head">
              <h1>{productName}</h1>
              <button
                type="button"
                className="nf-pd-share"
                aria-label={`Share ${productName}`}
                onClick={() => {
                  const url = window.location.href
                  if (navigator.share) {
                    navigator.share({ title: productName, url }).catch(() => {})
                    return
                  }
                  navigator.clipboard?.writeText(url).then(() => {
                    showToast({ type: 'success', message: 'Link copied', duration: 2000 })
                  }).catch(() => {})
                }}
              >
                <LuShare2 size={20} aria-hidden />
              </button>
              {(() => {
                const rating = Number((product as any)?.rating) || 0
                const reviewCount = Number((product as any)?.totalReviews) || 0
                if (rating <= 0 || reviewCount <= 0) return null
                return (
                  <div className="nf-pd-rate" aria-label={`Rated ${rating.toFixed(1)} from ${reviewCount} reviews`}>
                    <StarRating rating={rating} size={14} color="#CC972A" />
                    <span className="nf-pd-rate-score">{rating.toFixed(1)}</span>
                    <span className="nf-pd-rate-count">{reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}</span>
                  </div>
                )
              })()}
              {points.length ? (
                <ul className="nf-pd-points">
                  {points.map((point) => <li key={point}>{point}</li>)}
                </ul>
              ) : lede ? <p className="nf-pd-lede">{lede}</p> : null}
              <div className="nf-pd-priceblock">
                {saleOff > 0 ? <p className="nf-pd-off">{saleOff}% OFF</p> : null}
                <p className="nf-pd-sale">{salePrice > 0 ? rupeeAmount(salePrice) : 'Price on request'}</p>
                {saleMrp ? <p className="nf-pd-mrp">{rupeeAmount(saleMrp)}</p> : null}
                <p className="nf-pd-tax">MRP (Incl. of all taxes)</p>
              </div>
            </div>
            {about ? (
              <section className="nf-pd-brief" aria-labelledby="nf-pd-story-title">
                <h2 id="nf-pd-story-title">Our Story</h2>
                <div className="nf-pd-brief-text" lang="en">
                  {about
                    .split(/\n{2,}/)
                    .map((para) => para.trim())
                    .filter(Boolean)
                    .map((para, i) => (
                      <p key={i}>{para}</p>
                    ))}
                </div>
              </section>
            ) : null}

            {colorOptions.length ? (
              <div className="nf-pd-colors-wrap">
                <p className="nf-pd-kicker">Colour{colorName ? ` · ${colorName}` : ''}</p>
                <div className="nf-pd-colors" role="listbox" aria-label="Select colour">
                  {colorOptions.map((tone) => {
                    const on = tone.toLowerCase() === colorName.toLowerCase() || (!colorName && tone === colorOptions[0])
                    return (
                      <button
                        key={tone}
                        type="button"
                        className="nf-pd-color"
                        role="option"
                        aria-selected={on}
                        aria-label={tone}
                        title={tone}
                        onClick={() => {
                          setColorName(tone)
                          setVariantIndex(0)
                        }}
                      >
                        <span className="nf-pd-color-swatch" style={{ background: colorSwatch(tone) }} aria-hidden />
                        <span className="nf-pd-color-name">{tone}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : null}

            {visibleOffers.length ? (
              <div className="nf-pd-variants-wrap">
                <p className="nf-pd-kicker">Select variant</p>
                <div className="nf-pd-variants" role="listbox" aria-label="Select variant">
                  {visibleOffers.map((offer, index) => {
                    const on = index === (visibleOffers[variantIndex] ? variantIndex : 0)
                    return (
                      <button
                        key={offer.id || offer.label}
                        type="button"
                        className="nf-pd-variant"
                        role="option"
                        aria-selected={on}
                        aria-pressed={on}
                        onClick={() => setVariantIndex(index)}
                      >
                        <span className="nf-pd-variant-size">{offer.label}</span>
                        <span className="nf-pd-variant-price">{rupeeAmount(offer.price)}</span>
                        {offer.mrp ? <span className="nf-pd-variant-mrp">{rupeeAmount(offer.mrp)}</span> : null}
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : null}

            <div className="nf-pd-buy">
              <div className="nf-pd-qty">
                <button type="button" className="nf-pd-step" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))}>−</button>
                <span>{quantity}</span>
                <button type="button" className="nf-pd-step" aria-label="Increase quantity" disabled={quantity >= maxQty} onClick={() => setQuantity((value) => Math.min(maxQty, value + 1))}>+</button>
              </div>
              <button
                type="button"
                className="nf-pd-cart"
                disabled={outOfStock || isAdding}
                onClick={handleAddToCart}
              >
                {isAdding ? 'Adding…' : 'Add to cart'}
              </button>
            </div>

            <p className="nf-pd-bulk">
              <FaWhatsapp size={16} aria-hidden />
              <a href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(`I want to buy ${productName} in bulk.`)}`} target="_blank" rel="noreferrer">
                Want to buy in bulk? Chat with us
              </a>
            </p>

            <ul className="nf-pd-perks" aria-label="Shopping benefits">
              <li>
                <LuTruck size={28} strokeWidth={1.6} aria-hidden />
                <span>Free Shipping on Orders Above ₹2000</span>
              </li>
              <li>
                <LuHeadset size={28} strokeWidth={1.6} aria-hidden />
                <span>360° Customer Support</span>
              </li>
              <li>
                <LuSprout size={28} strokeWidth={1.6} aria-hidden />
                <span>Farm Fresh Environment</span>
              </li>
              <li>
                <LuClipboardCheck size={28} strokeWidth={1.6} aria-hidden />
                <span>40+ Quality Checks</span>
              </li>
            </ul>
          </div>
        </div>

        {!loading && product && activeInfo ? (
          <section className="nf-pd-info" aria-label="Product information">
            <div className="nf-pd-info-tabs" role="tablist" aria-label="Product details">
              {infoSections.map((section) => {
                const on = section.id === activeInfo.id
                return (
                  <button
                    key={section.id}
                    type="button"
                    className="nf-pd-info-tab"
                    role="tab"
                    aria-selected={on}
                    id={`nf-pd-tab-${section.id}`}
                    aria-controls={`nf-pd-panel-${section.id}`}
                    onClick={() => setInfoTab(section.id)}
                  >
                    {section.label}
                  </button>
                )
              })}
            </div>
            <div
              className="nf-pd-info-panel"
              role="tabpanel"
              id={`nf-pd-panel-${activeInfo.id}`}
              aria-labelledby={`nf-pd-tab-${activeInfo.id}`}
            >
              <h2>{activeInfo.label}</h2>
              {activeInfo.text ? <p>{activeInfo.text}</p> : null}
              {activeInfo.points.length ? (
                <ul>
                  {activeInfo.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              ) : null}
              {!activeInfo.text && activeInfo.points.length === 0 && activeInfo.empty ? (
                <p className="nf-pd-info-empty">{activeInfo.empty}</p>
              ) : null}
            </div>
          </section>
        ) : null}

        {!loading && product ? (
          <>
            <CustomerReviews
              productId={parsedId}
              reviews={reviews}
              onReviewAdded={(review) => setReviews((prev) => [review, ...prev])}
              onReviewDeleted={(id) => setReviews((prev) => prev.filter((item) => item.id !== id))}
            />
            <ProductFaqs />
            <RelatedProducts
              currentProductId={parsedId}
              categoryId={categoryId}
              categoryName={categoryName}
            />
          </>
        ) : null}
      </div>

      <FooterOne />
      <ScrollToTop />
    </>
  )
}