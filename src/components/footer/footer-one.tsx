'use client'

import SiteLogo from '@/components/brand/site-logo'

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

import { Link } from '@/lib/router'
import { FaFacebookF, FaInstagram, FaWhatsapp, FaYoutube } from 'react-icons/fa'
import { LuMail, LuPhone } from 'react-icons/lu'
import farmBg from '../../../KrishiX_App.png'

const SOCIAL = [
  { Icon: FaFacebookF, href: 'https://facebook.com', label: 'Facebook' },
  { Icon: FaInstagram, href: 'https://instagram.com', label: 'Instagram' },
  { Icon: FaWhatsapp, href: 'https://wa.me/918237978839', label: 'WhatsApp' },
  { Icon: FaYoutube, href: 'https://youtube.com', label: 'YouTube' },
]

const CATEGORIES = [
  { name: 'Ghee & Dairy', href: '/shop-v1?category=Ghee%20%26%20Dairy' },
  { name: 'Atta & Grains', href: '/shop-v1?category=Atta%20%26%20Grains' },
  { name: 'Natural Sweeteners', href: '/shop-v1?category=Natural%20Sweeteners' },
  { name: 'Snacks', href: '/shop-v1?category=Snacks' },
  { name: 'Shop All', href: '/shop' },
]

const POLICIES = [
  { name: 'Privacy Policy', href: '/privacy-policy' },
  { name: 'Cancellation Policy', href: '/cancellation-policy' },
  { name: 'Shipping Policy', href: '/shipping-policy' },
  { name: 'Refund Policy', href: '/return-policy' },
  { name: 'Terms of Service', href: '/terms-and-conditions' },
  { name: 'Sitemap', href: '/sitemap' },
]

export default function FooterOne() {
  return (
    <footer className="nf-footer font-sans">
      <img src={farmBg} alt="" className="nf-footer-scene" />
      <div className="nf-footer-inner">
        <p className="nf-footer-tagline">Be a part of the Native Flavours family, and grab the best deals</p>

        <div className="nf-footer-board">
          <nav className="nf-footer-cats" aria-label="Categories">
            <p className="nf-footer-kicker">Categories</p>
            {CATEGORIES.map((item) => (
              <Link key={item.name} to={item.href} className="nf-footer-cat">{item.name}</Link>
            ))}
          </nav>

          <nav className="nf-footer-policies" aria-label="Policies">
            <p className="nf-footer-kicker">Policies</p>
            {POLICIES.map((item) => (
              <Link key={item.name} to={item.href} className="nf-footer-policy">{item.name}</Link>
            ))}
          </nav>

          <Link to="/" aria-label="Native Flavours home" className="nf-footer-logo">
            <SiteLogo size={120} />
          </Link>

          <div className="nf-footer-legal">
            <p className="nf-footer-kicker">Marketed by</p>
            <p>Native Flavours</p>
            <p>FSSAI Lic. No. 21523045000358</p>
            <p>
              P-35, Beside Vasantrao Naik Institute of Nursing,<br />
              Old Jalna, Jalna,<br />
              Maharashtra 431203
            </p>
          </div>
        </div>

        <div className="nf-footer-care">
          <p>Customer care</p>
          <a className="nf-footer-contact" href="https://wa.me/918237978839">
            <LuPhone size={16} aria-hidden />
            <span>+91 82379 78839</span>
          </a>
          <a className="nf-footer-contact" href="mailto:info@nativeflavoursindia.com">
            <LuMail size={16} aria-hidden />
            <span>info@nativeflavoursindia.com</span>
          </a>
        </div>

        <div className="nf-footer-socials">
          {SOCIAL.map(({ Icon, href, label }) => (
            <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={label} className="nf-footer-social">
              <Icon size={15} />
            </a>
          ))}
        </div>
      </div>
    </footer>
  )
}
