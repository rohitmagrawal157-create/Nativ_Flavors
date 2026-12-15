'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LuMinus, LuPlus, LuTrash2 } from 'react-icons/lu'
import NavbarOne from '@/components/navbar/navbar-one'
import FooterOne from '@/components/footer/footer-one'
import ScrollToTop from '@/components/scroll-to-top'
import { Link, useNavigate } from '@/lib/router'
import { blankPhoto } from '@/lib/blank-photo'
import { apiClient } from '@/api/client'
import {
  getCart,
  getCheckout,
  removeFromCartItem,
  updateCartItem,
  type CartLine,
} from '@/api/cart.api'

const FREE_SHIP_AT = 499
const SHIP_FEE = 99

type ContactForm = {
  fullName: string
  email: string
  phone: string
}

type ShippingForm = {
  address1: string
  address2: string
  city: string
  state: string
  pincode: string
  note: string
}

const EMPTY_CONTACT: ContactForm = {
  fullName: '',
  email: '',
  phone: '',
}

const EMPTY_SHIPPING: ShippingForm = {
  address1: '',
  address2: '',
  city: '',
  state: '',
  pincode: '',
  note: '',
}

function money(value: unknown) {
  const num = parseFloat(String(value ?? '').replace(/[^0-9.]/g, ''))
  return Number.isFinite(num) ? num : 0
}

function rupee(value: number) {
  return `₹${Math.round(value).toLocaleString('en-IN')}`
}

function hasToken() {
  try {
    return Boolean(window.localStorage.getItem('access_token'))
  } catch {
    return false
  }
}

function unitPrice(line: CartLine) {
  return money(line.product?.price) || (line.quantity > 0 ? line.subtotal / line.quantity : 0)
}

function lineTotal(line: CartLine) {
  const fromApi = money(line.subtotal)
  if (fromApi > 0) return fromApi
  return unitPrice(line) * line.quantity
}

export default function CartPage() {
  const navigate = useNavigate()
  const [lines, setLines] = useState<CartLine[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<number | null>(null)
  const [contact, setContact] = useState<ContactForm>(EMPTY_CONTACT)
  const [shipping, setShipping] = useState<ShippingForm>(EMPTY_SHIPPING)
  const [shipMethod, setShipMethod] = useState<'free' | 'fast'>('free')
  const [payment, setPayment] = useState<'cod' | 'card'>('cod')
  const [terms, setTerms] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [note, setNote] = useState('')
  const [placing, setPlacing] = useState(false)
  const paying = useRef(false)

  const load = useCallback(async () => {
    setLoading(true)
    setNote('')
    try {
      let next = await getCart()
      if (!next.lines.length) {
        const checkout = await getCheckout()
        if (checkout.lines.length) next = { lines: checkout.lines }
      }
      setLines(next.lines)
    } catch {
      setLines([])
      setNote('Could not load your cart. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    const onChange = () => load()
    window.addEventListener('cart:changed', onChange)
    window.addEventListener('auth:changed', onChange)
    return () => {
      window.removeEventListener('cart:changed', onChange)
      window.removeEventListener('auth:changed', onChange)
    }
  }, [load])

  useEffect(() => {
    try {
      const savedContact = window.localStorage.getItem('nf_cart_contact')
      const savedShipping = window.localStorage.getItem('nf_cart_shipping')
      if (savedContact) setContact({ ...EMPTY_CONTACT, ...JSON.parse(savedContact) })
      if (savedShipping) setShipping({ ...EMPTY_SHIPPING, ...JSON.parse(savedShipping) })
    } catch {
      /* ignore */
    }
  }, [])

  const subtotal = useMemo(
    () => lines.reduce((sum, line) => sum + lineTotal(line), 0),
    [lines],
  )
  const shippingCost = shipMethod === 'fast' || subtotal < FREE_SHIP_AT ? SHIP_FEE : 0
  const total = subtotal + shippingCost

  useEffect(() => {
    if (subtotal >= FREE_SHIP_AT && shipMethod === 'fast') return
    if (subtotal >= FREE_SHIP_AT) setShipMethod('free')
  }, [subtotal, shipMethod])

  const updateContact = (key: keyof ContactForm, value: string) => {
    setContact((prev) => {
      const next = { ...prev, [key]: value }
      window.localStorage.setItem('nf_cart_contact', JSON.stringify(next))
      return next
    })
    setErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  const updateShipping = (key: keyof ShippingForm, value: string) => {
    setShipping((prev) => {
      const next = { ...prev, [key]: value }
      window.localStorage.setItem('nf_cart_shipping', JSON.stringify(next))
      return next
    })
    setErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  const changeQty = async (line: CartLine, quantity: number) => {
    if (busyId || quantity < 1) return
    setBusyId(line.id)
    setNote('')
    const prev = lines
    setLines((list) =>
      list.map((item) =>
        item.id === line.id
          ? { ...item, quantity, subtotal: unitPrice(item) * quantity }
          : item,
      ),
    )
    try {
      const state = await updateCartItem(line.id, quantity)
      setLines(state.lines)
      window.dispatchEvent(new Event('cart:changed'))
    } catch {
      setLines(prev)
      setNote('Could not update quantity.')
    } finally {
      setBusyId(null)
    }
  }

  const removeLine = async (line: CartLine) => {
    if (busyId) return
    setBusyId(line.id)
    setNote('')
    const prev = lines
    setLines((list) => list.filter((item) => item.id !== line.id))
    try {
      const state = await removeFromCartItem(line.id)
      setLines(state.lines)
      window.dispatchEvent(new Event('cart:changed'))
      setNote('Item removed')
    } catch {
      setLines(prev)
      setNote('Could not remove item.')
    } finally {
      setBusyId(null)
    }
  }

  const validate = () => {
    const next: Record<string, string> = {}
    if (!contact.fullName.trim()) next.fullName = 'Enter your full name'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email.trim())) next.email = 'Enter a valid email'
    if (!/^\d{10}$/.test(contact.phone.trim())) next.phone = 'Enter a 10-digit mobile number'
    if (!shipping.address1.trim()) next.address1 = 'Enter address line 1'
    if (!shipping.city.trim()) next.city = 'Enter city'
    if (!shipping.state.trim()) next.state = 'Enter state'
    if (!/^\d{6}$/.test(shipping.pincode.trim())) next.pincode = 'Enter a 6-digit pincode'
    if (!terms) next.terms = 'Please accept the terms'
    if (!lines.length) next.cart = 'Your cart is empty'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const submitOrder = async (paymentReference: string | null) => {
    await apiClient.post('/api/place-order', {
      billing_address: {
        full_name: contact.fullName.trim(),
        email: contact.email.trim(),
        mobile: contact.phone.trim(),
        city: shipping.city.trim(),
        state: shipping.state.trim(),
        pincode: shipping.pincode.trim(),
        address1: shipping.address1.trim(),
        address2: shipping.address2.trim() || null,
        note: shipping.note.trim() || null,
      },
      shipping_method: shipMethod,
      payment_method: payment,
      coupon_code: null,
      items: lines.map((line) => ({
        cart_id: line.id,
        product_id: line.productId || line.product?.id,
        variant_id: line.variantId ?? null,
        quantity: line.quantity,
        price: unitPrice(line),
      })),
      subtotal,
      shipping_cost: shippingCost,
      coupon_discount: 0,
      total,
      payment_reference: paymentReference,
    })
  }

  const payWithRazorpay = () => new Promise<string>((resolve, reject) => {
    const amount = Math.round(total * 100)
    fetch('/api/razorpay/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount, receipt: `nf_${Date.now()}` }),
    })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}))
        if (!response.ok || !data.orderId || !data.key) {
          throw new Error(data.error || 'Could not start Razorpay checkout')
        }
        await new Promise<void>((done, fail) => {
          if ((window as any).Razorpay) {
            done()
            return
          }
          const script = document.createElement('script')
          script.src = 'https://checkout.razorpay.com/v1/checkout.js'
          script.onload = () => done()
          script.onerror = () => fail(new Error('Razorpay checkout could not load'))
          document.body.appendChild(script)
        })
        const checkout = new (window as any).Razorpay({
          key: data.key,
          amount: data.amount,
          currency: data.currency || 'INR',
          name: 'Native Flavours',
          description: 'Order payment',
          order_id: data.orderId,
          prefill: {
            name: contact.fullName.trim(),
            email: contact.email.trim(),
            contact: contact.phone.trim(),
          },
          theme: { color: '#2F4A3A' },
          handler: async (paymentResult: {
            razorpay_payment_id: string
            razorpay_order_id: string
            razorpay_signature: string
          }) => {
            try {
              const verified = await fetch('/api/razorpay/verify-payment', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(paymentResult),
              })
              const result = await verified.json().catch(() => ({}))
              if (!verified.ok || !result.ok) {
                throw new Error(result.error || 'Payment verification failed')
              }
              resolve(paymentResult.razorpay_payment_id)
            } catch (error) {
              reject(error)
            }
          },
          modal: {
            ondismiss: () => reject(new Error('Payment cancelled')),
          },
        })
        checkout.on('payment.failed', (failed: { error?: { description?: string } }) => {
          reject(new Error(failed?.error?.description || 'Payment failed'))
        })
        checkout.open()
      })
      .catch(reject)
  })

  const placeOrder = async () => {
    if (paying.current) return
    if (!hasToken()) {
      navigate(`/login?returnUrl=${encodeURIComponent('/cart')}`)
      return
    }
    if (!validate()) {
      setNote('Please complete the highlighted fields.')
      return
    }
    paying.current = true
    setPlacing(true)
    setNote('')
    try {
      const paymentReference = payment === 'card' ? await payWithRazorpay() : null
      await submitOrder(paymentReference)
      setNote(payment === 'card' ? 'Payment received. Order placed.' : 'Order placed successfully.')
      setLines([])
      window.dispatchEvent(new Event('cart:changed'))
      setTimeout(() => navigate('/'), 900)
    } catch (err: any) {
      setNote(
        err?.response?.data?.message
          || err?.response?.data?.error
          || err?.message
          || 'Could not place order. Please try again.',
      )
    } finally {
      paying.current = false
      setPlacing(false)
    }
  }

  return (
    <div className="nf-cart-page">
      <NavbarOne />

      <main className="nf-cart">
        <header className="nf-cart-head">
          <p className="nf-cart-kicker">Checkout</p>
          <h1>Your Cart</h1>
          <p className="nf-cart-sub">
            {loading
              ? 'Loading your selected products…'
              : lines.length
                ? `${lines.length} ${lines.length === 1 ? 'item' : 'items'} ready for checkout`
                : 'Add products from the shop to continue.'}
          </p>
        </header>

        {note ? <p className="nf-cart-note" role="status">{note}</p> : null}

        {loading ? (
          <div className="nf-cart-skel" aria-hidden />
        ) : lines.length === 0 ? (
          <div className="nf-cart-empty">
            <h2>Your cart is empty</h2>
            <p>Browse Native Flavours and add jars you love.</p>
            <Link to="/" className="nf-cart-cta">Continue shopping</Link>
          </div>
        ) : (
          <div className="nf-cart-layout">
            <div className="nf-cart-forms">
              <section className="nf-cart-card" aria-labelledby="nf-cart-contact">
                <h2 id="nf-cart-contact">Contact information</h2>
                <div className="nf-cart-grid">
                  <label className="nf-cart-field nf-cart-field-full">
                    <span>Full name</span>
                    <input
                      type="text"
                      value={contact.fullName}
                      placeholder="Your full name"
                      onChange={(event) => updateContact('fullName', event.target.value)}
                    />
                    {errors.fullName ? <em>{errors.fullName}</em> : null}
                  </label>
                  <label className="nf-cart-field">
                    <span>Email</span>
                    <input
                      type="email"
                      value={contact.email}
                      placeholder="you@email.com"
                      onChange={(event) => updateContact('email', event.target.value)}
                    />
                    {errors.email ? <em>{errors.email}</em> : null}
                  </label>
                  <label className="nf-cart-field">
                    <span>Mobile</span>
                    <input
                      type="tel"
                      value={contact.phone}
                      placeholder="10-digit mobile"
                      maxLength={10}
                      onChange={(event) => updateContact('phone', event.target.value.replace(/\D/g, '').slice(0, 10))}
                    />
                    {errors.phone ? <em>{errors.phone}</em> : null}
                  </label>
                </div>
              </section>

              <section className="nf-cart-card" aria-labelledby="nf-cart-shipping">
                <h2 id="nf-cart-shipping">Shipping information</h2>
                <div className="nf-cart-grid">
                  <label className="nf-cart-field nf-cart-field-full">
                    <span>Address line 1</span>
                    <input
                      type="text"
                      value={shipping.address1}
                      placeholder="House no., street"
                      onChange={(event) => updateShipping('address1', event.target.value)}
                    />
                    {errors.address1 ? <em>{errors.address1}</em> : null}
                  </label>
                  <label className="nf-cart-field nf-cart-field-full">
                    <span>Address line 2</span>
                    <input
                      type="text"
                      value={shipping.address2}
                      placeholder="Apartment, landmark (optional)"
                      onChange={(event) => updateShipping('address2', event.target.value)}
                    />
                  </label>
                  <label className="nf-cart-field">
                    <span>City</span>
                    <input
                      type="text"
                      value={shipping.city}
                      placeholder="City"
                      onChange={(event) => updateShipping('city', event.target.value)}
                    />
                    {errors.city ? <em>{errors.city}</em> : null}
                  </label>
                  <label className="nf-cart-field">
                    <span>State</span>
                    <input
                      type="text"
                      value={shipping.state}
                      placeholder="State"
                      onChange={(event) => updateShipping('state', event.target.value)}
                    />
                    {errors.state ? <em>{errors.state}</em> : null}
                  </label>
                  <label className="nf-cart-field">
                    <span>Pincode</span>
                    <input
                      type="text"
                      value={shipping.pincode}
                      placeholder="6-digit pincode"
                      maxLength={6}
                      onChange={(event) => updateShipping('pincode', event.target.value.replace(/\D/g, '').slice(0, 6))}
                    />
                    {errors.pincode ? <em>{errors.pincode}</em> : null}
                  </label>
                  <label className="nf-cart-field nf-cart-field-full">
                    <span>Delivery note</span>
                    <textarea
                      rows={3}
                      value={shipping.note}
                      placeholder="Any special delivery instructions"
                      onChange={(event) => updateShipping('note', event.target.value)}
                    />
                  </label>
                </div>

                <div className="nf-cart-ship-methods">
                  <p>Shipping method</p>
                  <label className={`nf-cart-choice${shipMethod === 'free' ? ' is-on' : ''}`}>
                    <input
                      type="radio"
                      name="ship"
                      checked={shipMethod === 'free'}
                      disabled={subtotal < FREE_SHIP_AT}
                      onChange={() => setShipMethod('free')}
                    />
                    <span>
                      Free shipping
                      <small>{subtotal >= FREE_SHIP_AT ? 'Eligible on this order' : `Available above ${rupee(FREE_SHIP_AT)}`}</small>
                    </span>
                  </label>
                  <label className={`nf-cart-choice${shipMethod === 'fast' ? ' is-on' : ''}`}>
                    <input
                      type="radio"
                      name="ship"
                      checked={shipMethod === 'fast' || subtotal < FREE_SHIP_AT}
                      onChange={() => setShipMethod('fast')}
                    />
                    <span>
                      Standard delivery · {rupee(SHIP_FEE)}
                      <small>Ships carefully packed pan-India</small>
                    </span>
                  </label>
                </div>
              </section>
            </div>

            <aside className="nf-cart-summary" aria-label="Order summary">
              <section className="nf-cart-card">
                <h2>Selected products</h2>
                <ul className="nf-cart-lines">
                  {lines.map((line) => {
                    const photo = line.product?.image || blankPhoto
                    const name = line.product?.name || 'Product'
                    const meta = [line.variantMeta?.size, line.variantMeta?.color].filter(Boolean).join(' · ')
                    return (
                      <li key={line.id} className="nf-cart-line">
                        <img src={photo} alt="" onError={(event) => { event.currentTarget.src = blankPhoto }} />
                        <div className="nf-cart-line-copy">
                          <h3>{name}</h3>
                          {meta ? <p>{meta}</p> : null}
                          <div className="nf-cart-line-actions">
                            <div className="nf-cart-qty">
                              <button
                                type="button"
                                aria-label="Decrease quantity"
                                disabled={busyId === line.id || line.quantity <= 1}
                                onClick={() => changeQty(line, line.quantity - 1)}
                              >
                                <LuMinus size={14} aria-hidden />
                              </button>
                              <span>{line.quantity}</span>
                              <button
                                type="button"
                                aria-label="Increase quantity"
                                disabled={busyId === line.id}
                                onClick={() => changeQty(line, line.quantity + 1)}
                              >
                                <LuPlus size={14} aria-hidden />
                              </button>
                            </div>
                            <button
                              type="button"
                              className="nf-cart-remove"
                              aria-label={`Remove ${name}`}
                              disabled={busyId === line.id}
                              onClick={() => removeLine(line)}
                            >
                              <LuTrash2 size={15} aria-hidden />
                            </button>
                          </div>
                        </div>
                        <p className="nf-cart-line-price">{rupee(lineTotal(line))}</p>
                      </li>
                    )
                  })}
                </ul>
              </section>

              <section className="nf-cart-card">
                <h2>Price details</h2>
                <dl className="nf-cart-totals">
                  <div><dt>Subtotal</dt><dd>{rupee(subtotal)}</dd></div>
                  <div><dt>Shipping</dt><dd>{shippingCost ? rupee(shippingCost) : 'Free'}</dd></div>
                  <div className="nf-cart-total"><dt>Total</dt><dd>{rupee(total)}</dd></div>
                </dl>

                <div className="nf-cart-pay">
                  <p>Payment</p>
                  <label className={`nf-cart-choice${payment === 'cod' ? ' is-on' : ''}`}>
                    <input type="radio" name="pay" checked={payment === 'cod'} onChange={() => setPayment('cod')} />
                    <span>Cash on delivery</span>
                  </label>
                  <label className={`nf-cart-choice${payment === 'card' ? ' is-on' : ''}`}>
                    <input type="radio" name="pay" checked={payment === 'card'} onChange={() => setPayment('card')} />
                    <span>Pay online with Razorpay</span>
                  </label>
                </div>

                <label className="nf-cart-terms">
                  <input type="checkbox" checked={terms} onChange={(event) => setTerms(event.target.checked)} />
                  <span>I agree to the terms and conditions</span>
                </label>
                {errors.terms ? <em className="nf-cart-err">{errors.terms}</em> : null}

                <button
                  type="button"
                  className="nf-cart-place"
                  disabled={placing}
                  onClick={placeOrder}
                >
                  {placing ? 'Placing order…' : `Place order · ${rupee(total)}`}
                </button>
              </section>
            </aside>
          </div>
        )}
      </main>

      <FooterOne />
      <ScrollToTop />
    </div>
  )
}
