'use client'

import SiteLogo from '@/components/brand/site-logo'
import farmBg from '@/assets/img/KrishiX_App-01.jpg'

// src/components/footer/footer-one.tsx
// =============================================================================
//  FooterOne — Native Flavours
//
//  BRAND COLOURS:
//  Clay Forest #2F4A3A, Turmeric #C7922E, River Stone #6E736F, Milk #F6F3EE, Seed Husk #5A4634
//
//  ENHANCEMENTS:
//  · Trust badges (ISO, quality, made in India)
//  · Subtle entrance animations (fade-up, slide)
//  · Better responsive breakpoints
//  · Interactive hover states with scale/shadows
//  · Industry awards / certifications strip
//  · No internal back-to-top button (handled by global ScrollToTop)
// =============================================================================

import { useState, type FormEvent } from 'react'
import { Link }                from '@/lib/router'
import {
  FaFacebookF, FaInstagram, FaWhatsapp,
  FaLinkedin,  FaYoutube,  FaPinterest,
} from 'react-icons/fa'
import { LuMail, LuSend, LuMapPin } from 'react-icons/lu'

const CATEGORIES = [
  { name: 'Ghee & Dairy',       href: '/shop-v1?category=Ghee%20%26%20Dairy' },
  { name: 'Atta & Grains',      href: '/shop-v1?category=Atta%20%26%20Grains' },
  { name: 'Natural Sweeteners', href: '/shop-v1?category=Natural%20Sweeteners' },
  { name: 'Snacks',             href: '/shop-v1?category=Snacks' },
  { name: 'Shop All',           href: '/shop' },
]

const SOCIAL = [
  { Icon: FaFacebookF, href: 'https://facebook.com',  label: 'Facebook',  color: '#1877F2' },
  { Icon: FaInstagram, href: 'https://instagram.com', label: 'Instagram', color: '#E1306C' },
  { Icon: FaPinterest, href: 'https://pinterest.com', label: 'Pinterest', color: '#E60023' },
  { Icon: FaYoutube,   href: 'https://youtube.com',   label: 'YouTube',   color: '#FF0000' },
  { Icon: FaLinkedin,  href: 'https://linkedin.com',  label: 'LinkedIn',  color: '#0A66C2' },
]

const PAYMENT = ['Visa', 'Mastercard', 'RuPay', 'UPI', 'Net Banking']

// ─────────────────────────────────────────────────────────────────────────────
//  SUB-COMPONENTS
// ─────────────────────────────────────────────────────────────────────────────
function Newsletter() {
  const [email,   setEmail]   = useState('')
  const [status,  setStatus]  = useState<'idle'|'sending'|'done'>('idle')
  const [touched, setTouched] = useState(false)
  const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (!isValid) return
    setStatus('sending')
    setTimeout(() => { setStatus('done'); setEmail('') }, 1000)
  }

  if (status === 'done') {
    return (
      <div className="flex items-center gap-2.5 rounded-md border border-turmeric/45 bg-turmeric/15 px-4 py-3 text-[13.5px] font-medium text-forest">
        <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-forest text-xs text-milk">✓</span>
        You're on the list. We'll write when a new batch is packed.
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="mx-auto flex max-w-[420px] overflow-hidden rounded-[10px] border border-forest bg-white focus-within:border-turmeric focus-within:shadow-[0_0_0_2px_rgba(199,146,46,0.35)]">
        <input
          type="email"
          className="h-12 min-w-0 flex-1 border-0 bg-transparent px-3.5 font-sans text-[13px] text-forest outline-none placeholder:text-stone"
          placeholder="Your email"
          value={email}
          onChange={e => { setEmail(e.target.value); setTouched(false) }}
          aria-label="Email for newsletter"
        />
        <button type="submit" className="flex h-12 shrink-0 cursor-pointer items-center border-0 bg-forest px-5 text-milk hover:opacity-90 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-turmeric disabled:cursor-not-allowed disabled:opacity-55" disabled={status==='sending'} aria-label={status==='sending' ? 'Sending' : 'Subscribe'}>
          <LuSend size={16}/>
        </button>
      </div>
      {touched && !isValid && (
        <p className="mt-2 text-[13px] text-husk">
          Please enter a valid email address.
        </p>
      )}
    </form>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
//  MAIN FOOTER
// ─────────────────────────────────────────────────────────────────────────────
const linkClass = 'inline-flex min-h-11 items-center text-[15px] font-medium text-forest no-underline hover:underline hover:underline-offset-4 focus-visible:rounded-lg focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-turmeric'

export default function FooterOne() {
  return (
    <footer
      className="relative min-h-[620px] bg-milk bg-cover bg-bottom bg-no-repeat font-sans text-forest"
      style={{
        backgroundImage: `linear-gradient(180deg, rgba(246,243,238,0.94) 0%, rgba(246,243,238,0.78) 36%, rgba(246,243,238,0.22) 58%, rgba(246,243,238,0) 78%), url("${String(farmBg).replace(/"/g, '')}")`,
      }}
    >
      <div className="relative z-[1] mx-auto w-[min(1100px,calc(100%-32px))] pt-12 pb-[150px] max-[1100px]:w-[min(1100px,calc(100%-96px))] max-[800px]:w-[min(1100px,calc(100%-32px))] max-[800px]:pb-[120px]">
        <div className="flex justify-center">
          <Link to="/" aria-label="Native Flavours home" className="inline-flex focus-visible:rounded-lg focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-turmeric">
            <SiteLogo size={156} />
          </Link>
        </div>

        <div className="mx-auto mt-8 max-w-[460px] text-center">
          <h2 className="m-0 font-serif text-[clamp(22px,2.4vw,28px)] font-semibold tracking-wide text-forest uppercase">Stay in touch</h2>
          <p className="mx-auto mt-2.5 mb-4.5 max-w-[420px] text-[15px] leading-relaxed text-ink">A short note when a new batch is packed. No daily offers.</p>
          <Newsletter />
        </div>

        <div className="mx-auto mt-10 grid max-w-[860px] grid-cols-1 gap-y-8 text-left text-sm leading-relaxed text-forest md:grid-cols-2 md:gap-x-10">
          <div>
            <p className="m-0 text-[12px] font-semibold tracking-[0.14em] text-stone">MARKETED BY</p>
            <p className="mt-2 mb-1 text-[15px] font-semibold">Native Flavours</p>
            <p className="m-0">FSSAI Lic. No. 21523045000358</p>
            <p className="mt-2 mb-0 flex items-start gap-2">
              <LuMapPin size={16} className="mt-0.5 shrink-0" aria-hidden />
              <span>P-35, Beside Vasantrao Naik Institute of Nursing, Old Jalna, Jalna, Maharashtra 431203</span>
            </p>
          </div>
          <div>
            <p className="m-0 text-[12px] font-semibold tracking-[0.14em] text-stone">MANUFACTURED & PACKED BY</p>
            <p className="mt-2 mb-1 text-[15px] font-semibold">AAIS Spice Foods Pvt. Ltd.</p>
            <p className="m-0">FSSAI Lic. No. 11522045000221</p>
            <p className="mt-2 mb-0 flex items-start gap-2">
              <LuMapPin size={16} className="mt-0.5 shrink-0" aria-hidden />
              <span>Plot No. E/37, In front of 132 KVA Sub Station, MIDC, Chikalthana, Chh. Sambhajinagar (Aurangabad), Maharashtra 431001</span>
            </p>
          </div>
        </div>

        <div className="mx-auto mt-8 max-w-[520px] text-center text-sm leading-relaxed text-forest">
          <p className="m-0 text-[12px] font-semibold tracking-[0.14em] text-stone">CUSTOMER CARE</p>
          <p className="mt-2 mb-1 flex items-center justify-center gap-2">
            <FaWhatsapp size={16} aria-hidden />
            <a className="text-forest no-underline focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-turmeric" href="https://wa.me/918237978839">WhatsApp: +91 82379 78839</a>
          </p>
          <p className="m-0 flex items-center justify-center gap-2">
            <LuMail size={16} aria-hidden />
            <a className="text-forest no-underline focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-turmeric" href="mailto:info@nativeflavoursindia.com">info@nativeflavoursindia.com</a>
          </p>
        </div>

        <nav className="mt-7 mb-4.5 flex flex-wrap justify-center gap-x-4.5 gap-y-2 pt-2" aria-label="Footer">
          {CATEGORIES.map((item) => (
            <Link key={item.name} to={item.href} className={linkClass}>{item.name}</Link>
          ))}
          <Link to="/about" className={linkClass}>Our Story</Link>
          <Link to="/contact" className={linkClass}>Contact</Link>
          <Link to="/faq" className={linkClass}>FAQs</Link>
        </nav>

        <div className="my-1 mb-4.5 flex flex-wrap justify-center gap-2" aria-label="Payment methods">
          {PAYMENT.map((name) => (
            <span key={name} className="rounded-md border border-forest/20 bg-white/70 px-2.5 py-1 text-xs font-semibold text-forest">{name}</span>
          ))}
        </div>

        <div className="mb-4 flex justify-center gap-2.5">
          {SOCIAL.map(({ Icon, href, label }) => (
            <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={label} className="flex h-[38px] w-[38px] items-center justify-center rounded-full border border-forest/25 bg-white/70 text-forest no-underline transition hover:-translate-y-0.5 focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-turmeric">
              <Icon size={14} />
            </a>
          ))}
        </div>

        <nav className="mt-7 mb-4.5 flex flex-wrap justify-center gap-x-4.5 gap-y-2 pt-2" aria-label="Policies">
          <Link to="/privacy-policy" className={linkClass}>Privacy Policy</Link>
          <Link to="/terms-and-conditions" className={linkClass}>Terms</Link>
          <Link to="/shipping-policy" className={linkClass}>Shipping</Link>
          <Link to="/return-policy" className={linkClass}>Returns</Link>
        </nav>

        <p className="m-0 border-t border-forest/20 pt-3.5 text-center text-[13px] text-forest">© {new Date().getFullYear()} Native Flavours. All rights reserved.</p>
      </div>
    </footer>
  )
}
