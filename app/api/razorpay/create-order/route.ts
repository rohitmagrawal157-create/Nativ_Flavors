import { NextResponse } from 'next/server'

const recentOrders = new Map<number, { orderId: string; amount: number; currency: string; at: number }>()

export async function POST(request: Request) {
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY
  const secret = process.env.RAZORPAY_KEY_SECRET
  if (!keyId || !secret) {
    return NextResponse.json({ error: 'Razorpay is not configured' }, { status: 500 })
  }

  const body = await request.json().catch(() => ({}))
  const amount = Number(body?.amount)
  if (!Number.isFinite(amount) || amount < 100) {
    return NextResponse.json({ error: 'Invalid payment amount' }, { status: 400 })
  }

  const cached = recentOrders.get(Math.round(amount))
  if (cached && Date.now() - cached.at < 120_000) {
    return NextResponse.json({
      key: keyId,
      orderId: cached.orderId,
      amount: cached.amount,
      currency: cached.currency,
    })
  }

  const receipt = String(body?.receipt || `nf_${Date.now()}`).slice(0, 40)
  const auth = Buffer.from(`${keyId}:${secret}`).toString('base64')
  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: Math.round(amount),
      currency: 'INR',
      receipt,
    }),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data?.id) {
    const description = data?.error?.description || 'Could not start Razorpay checkout'
    const limited = /too many requests/i.test(description)
    return NextResponse.json(
      { error: limited ? 'Razorpay is busy right now. Wait a minute, then try Pay online again.' : description },
      { status: limited ? 429 : 502 },
    )
  }

  recentOrders.set(Math.round(amount), {
    orderId: data.id,
    amount: data.amount,
    currency: data.currency || 'INR',
    at: Date.now(),
  })

  return NextResponse.json({
    key: keyId,
    orderId: data.id,
    amount: data.amount,
    currency: data.currency || 'INR',
  })
}
