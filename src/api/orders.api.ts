import { API_BASE_URL } from '@/lib/env'
import { apiClient } from './client'

export interface OrderProduct {
  productId: number
  productName: string
  image: string
  price: number
  quantity: number
}

export interface Order {
  id: string | number
  total: number
  paymentStatus: string
  status: string
  createdAt: string
  products: OrderProduct[]
}

export interface OrderDetailItem {
  orderId: number
  productId: number
  variantId: number | null
  quantity: number
  price: number
  productName: string
  productDetails: string
  image: string
}

function normalizeImageUrl(raw: unknown): string {
  if (!raw) return ''
  const s = String(raw).replace(/\\/g, '').trim().replace(/^"|"$/g, '')
  if (!s) return ''
  if (/^https?:\/\//i.test(s)) return s
  if (/^\/\//.test(s)) return window.location.protocol + s
  const base = (API_BASE_URL as string ?? '').trim().replace(/\/$/, '') || window.location.origin.replace(/\/$/, '')
  return `${base}/${s.replace(/^\//, '')}`
}

function normaliseStatus(raw: string): string {
  const map: Record<string, string> = {
    pending: 'Pending',
    confirmed: 'Confirmed',
    shipped: 'Shipped',
    completed: 'Completed',
    cancelled: 'Cancelled',
    cancel: 'Cancelled',
  }
  return map[String(raw || '').toLowerCase()] ?? (raw || 'Pending')
}

export async function fetchMyOrders(): Promise<Order[]> {
  const response = await apiClient.get('/api/my-orders')
  const raw: any[] = Array.isArray(response.data?.data)
    ? response.data.data
    : Array.isArray(response.data)
      ? response.data
      : []

  return raw.map((o: any): Order => ({
    id: o.order_id ?? o.id ?? 0,
    total: parseFloat(o.total_amount ?? o.total ?? 0) || 0,
    paymentStatus: o.payment_status ?? 'pending',
    status: normaliseStatus(o.order_status ?? o.status ?? 'Pending'),
    createdAt: o.date ?? o.created_at ?? '',
    products: Array.isArray(o.products)
      ? o.products.map((p: any): OrderProduct => ({
          productId: Number(p.product_id ?? 0),
          productName: p.name ?? p.product_name ?? 'Product',
          image: normalizeImageUrl(p.image ?? p.product_image),
          price: parseFloat(p.price ?? 0) || 0,
          quantity: parseInt(String(p.quantity ?? 1), 10) || 1,
        }))
      : [],
  }))
}

export async function fetchOrderDetails(orderId: string | number): Promise<OrderDetailItem[]> {
  const response = await apiClient.get(`/api/order-details/${orderId}`)
  const raw: any[] = Array.isArray(response.data?.data)
    ? response.data.data
    : Array.isArray(response.data)
      ? response.data
      : []

  return raw.map((item: any): OrderDetailItem => {
    const firstImage = item.product?.images?.[0]?.image ?? item.image ?? ''
    return {
      orderId: Number(item.order_id ?? 0),
      productId: Number(item.product_id ?? 0),
      variantId: item.variant_id ?? null,
      quantity: parseInt(String(item.quantity ?? 1), 10) || 1,
      price: parseFloat(item.price ?? 0) || 0,
      productName: item.product?.product_name ?? item.product_name ?? 'Product',
      productDetails: item.product?.product_details ?? '',
      image: normalizeImageUrl(firstImage),
    }
  })
}
