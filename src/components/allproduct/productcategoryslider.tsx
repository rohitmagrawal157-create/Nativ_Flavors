'use client'

import { API_BASE_URL } from '@/lib/env'

// src/components/ProductCategorySlider.tsx
import { Link } from '@/lib/router';
import { useRef, useEffect, useState, useCallback } from 'react';

const API_URL    = `${API_BASE_URL}/api/category-products`;
const PLACEHOLDER = 'https://placehold.co/480x600/f3f1ff/5B4FBE?text=No+Image';

const BRAND = 'linear-gradient(135deg,#1E3328 0%,#2F4A3A 55%,#4E6B58 100%)';
// const CTA   = 'linear-gradient(90deg,#2563EB,#06B6D4,#22C55E)';

const TAGS = [
  { label: 'NEW',  grad: 'linear-gradient(90deg,#2F4A3A,#EC4899)' },
  { label: 'HOT',  grad: 'linear-gradient(90deg,#4E6B58,#6E736F)' },
  { label: 'SALE', grad: 'linear-gradient(90deg,#2563EB,#06B6D4)' },
];

interface SlideItem {
  categoryId:    number;
  categoryName:  string;
  productName:   string;
  price:         string;
  originalPrice: string;
  image:         string;
  productId:     number;
  discountPct:   number | null;
}

function formatINR(val: string | number | null | undefined): string {
  const n = parseFloat(String(val ?? '0').replace(/[^0-9.]/g, ''));
  if (!n || isNaN(n)) return '₹0';
  return '₹' + Math.round(n).toLocaleString('en-IN');
}

async function fetchSlides(): Promise<SlideItem[]> {
  const res  = await fetch(API_URL, { headers: { Accept: 'application/json' } });
  const json = await res.json();
  const result: SlideItem[] = [];

  for (const cat of json.data ?? []) {
    const products = (cat.product ?? []).filter((p: any) => p.image);
    if (!products.length) continue;
    const first = products[0];
    const price  = parseFloat(String(first.price ?? '0'));
    const orig   = parseFloat(String(first.original_price ?? '0'));
    const disc   = orig > price && orig > 0 ? Math.round(((orig - price) / orig) * 100) : null;
    result.push({
      categoryId:   cat.category_id,
      categoryName: cat.category_name,
      productName:  first.name,
      price:        formatINR(first.price),
      originalPrice:formatINR(first.original_price),
      image:        first.image,
      productId:    first.product_id,
      discountPct:  disc,
    });
  }
  return result;
}

export default function ProductCategorySlider() {
  const [slides, setSlides]   = useState<SlideItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [current, setCurrent] = useState(0);
  const [perView, setPerView] = useState(5); // default for desktop
  const trackRef  = useRef<HTMLDivElement>(null);
  const autoRef   = useRef<ReturnType<typeof setInterval> | null>(null);
  const pausedRef = useRef(false);

  useEffect(() => {
    fetchSlides()
      .then(setSlides)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  // Responsive perView
  useEffect(() => {
    const calc = () => {
      const w = window.innerWidth;
      if (w >= 1280) setPerView(5);
      else if (w >= 768) setPerView(3);
      else setPerView(1);
    };
    calc();
    window.addEventListener('resize', calc);
    return () => window.removeEventListener('resize', calc);
  }, []);

  const maxIndex = Math.max(0, slides.length - perView);

  const scrollTo = useCallback((idx: number) => {
    const clamped = Math.max(0, Math.min(idx, maxIndex));
    setCurrent(clamped);
    const track = trackRef.current;
    if (!track) return;
    const card = track.children[0] as HTMLElement | null;
    if (!card) return;
    const gap = 24;
    const cardW = card.getBoundingClientRect().width + gap;
    track.style.transform = `translateX(-${clamped * cardW}px)`;
  }, [maxIndex]);

  // Auto-play
  useEffect(() => {
    if (!slides.length) return;
    const tick = () => {
      if (pausedRef.current) return;
      setCurrent(prev => {
        const next = prev >= maxIndex ? 0 : prev + 1;
        const track = trackRef.current;
        if (track) {
          const card = track.children[0] as HTMLElement | null;
          if (card) {
            const cardW = card.getBoundingClientRect().width + 24;
            track.style.transform = `translateX(-${next * cardW}px)`;
          }
        }
        return next;
      });
    };
    autoRef.current = setInterval(tick, 4000);
    return () => { if (autoRef.current) clearInterval(autoRef.current); };
  }, [slides.length, maxIndex]);


  const brandText = 'bg-clip-text text-transparent'
  const navBtn = 'absolute top-1/2 z-20 flex h-[46px] w-[46px] -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-0 bg-white p-0 text-[#374151] shadow-[0_6px_20px_rgba(0,0,0,0.12)] transition hover:scale-105 hover:bg-forest hover:text-milk focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-turmeric md:h-[52px] md:w-[52px]'

  return (
    <section className="overflow-hidden bg-white pt-12 pb-12 md:pt-[72px] md:pb-20">
      <div className="mx-auto max-w-[1400px] px-5">
        <div className="mb-12 text-center">
          <h3 className={`mb-3 inline-block text-[clamp(26px,5vw,36px)] leading-tight font-extrabold ${brandText}`} style={{ backgroundImage: BRAND }}>In the shop</h3>
          <div className="mx-auto mb-4 h-[3px] w-14 rounded-sm" style={{ background: BRAND }} />
          <p className="mx-auto max-w-[560px] text-base leading-relaxed text-[#6b7280]">
            A few foods from the current list.
          </p>
        </div>

        {loading ? (
          <div className="flex gap-6 px-16">
            {[1,2,3,4,5].map(i => <div key={i} className="aspect-3/4 flex-1 animate-pulse rounded-[20px] bg-[#eee]" />)}
          </div>
        ) : (
          <div
            className="relative"
            onMouseEnter={() => { pausedRef.current = true; }}
            onMouseLeave={() => { pausedRef.current = false; }}
          >
            <button type="button" className={`${navBtn} left-1.5`} onClick={() => scrollTo(current - 1)} aria-label="Previous">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 18 9 12 15 6"/>
              </svg>
            </button>

            <div className="mx-3 overflow-hidden md:mx-14 xl:mx-16">
              <div className="flex gap-6 transition-transform duration-500 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none" ref={trackRef}>
                {slides.map((slide, idx) => {
                  const tag = TAGS[idx % TAGS.length];
                  return (
                    <Link
                      key={slide.categoryId}
                      to={`/product-category/${slide.categoryId}`}
                      className="group relative block min-w-0 flex-[0_0_calc((100%-96px)/5)] overflow-hidden rounded-[20px] bg-[#faf9ff] no-underline shadow-[0_4px_20px_rgba(47,74,58,0.08)] transition hover:-translate-y-1.5 hover:shadow-[0_20px_40px_rgba(47,74,58,0.15)] max-[1279px]:flex-[0_0_calc((100%-48px)/3)] max-md:flex-[0_0_100%] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                    >
                      <div className="relative aspect-3/4 w-full overflow-hidden bg-milk">
                        <img
                          src={slide.image}
                          alt={slide.categoryName}
                          className="block h-full w-full object-cover transition duration-700 group-hover:scale-105 motion-reduce:transition-none"
                          loading="lazy"
                          onError={e => { (e.target as HTMLImageElement).src = PLACEHOLDER; }}
                        />
                        <div className="pointer-events-none absolute inset-0 bg-linear-to-b from-transparent from-35% to-black/60" />
                      </div>

                      <span className="absolute top-3.5 right-3.5 z-10 rounded-full px-3 py-1 text-[10px] font-extrabold tracking-widest text-white uppercase shadow-[0_2px_8px_rgba(0,0,0,0.18)]" style={{ background: tag.grad }}>{tag.label}</span>
                      {slide.discountPct ? (
                        <span className="absolute top-3.5 left-3.5 z-10 rounded-full bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#E8314A] shadow-[0_2px_8px_rgba(0,0,0,0.10)]">-{slide.discountPct}%</span>
                      ) : null}

                      <div className="absolute right-0 bottom-0 left-0 z-10 border-t border-forest/10 bg-white/95 px-3.5 pt-4 pb-4.5 backdrop-blur-md">
                        <span className={`mb-1 block truncate text-[10px] font-extrabold tracking-widest uppercase ${brandText}`} style={{ backgroundImage: BRAND }}>{slide.categoryName}</span>
                        <h4 className="mb-2 line-clamp-2 text-sm leading-snug font-bold text-[#111827]">{slide.productName}</h4>
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className={`text-base font-extrabold ${brandText}`} style={{ backgroundImage: BRAND }}>{slide.price}</span>
                          <span className="text-xs text-[#9ca3af] line-through">{slide.originalPrice}</span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>

            <button type="button" className={`${navBtn} right-1.5`} onClick={() => scrollTo(current + 1)} aria-label="Next">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
