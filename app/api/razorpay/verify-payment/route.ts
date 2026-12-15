import crypto from 'crypto'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  const secret = process.env.RAZORPAY_KEY_SECRET
  if (!secret) {
    return NextResponse.json({ error: 'Razorpay is not configured' }, { status: 500 })
  }

  const body = await request.json().catch(() => ({}))
  const orderId = String(body?.razorpay_order_id || '')
  const paymentId = String(body?.razorpay_payment_id || '')
  const signature = String(body?.razorpay_signature || '')
  if (!orderId || !paymentId || !signature) {
    return NextResponse.json({ error: 'Missing payment details' }, { status: 400 })
  }

  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex')

  if (expected !== signature) {
    return NextResponse.json({ ok: false, error: 'Payment verification failed' }, { status: 400 })
  }

  return NextResponse.json({ ok: true, paymentId })
}
