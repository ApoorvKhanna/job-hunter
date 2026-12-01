// Every payment goes through Razorpay Standard Checkout, over plain REST so
// the app carries no SDK. The server creates an Order in the account's
// currency, the browser opens Razorpay's modal on it (rupees: UPI and cards;
// dollars: cards), and the pack or money is credited once the payment is
// captured.
//
// Two paths credit, both through settleOrder, which credits an order once:
// the return to our page after the modal closes (settleReturn below,
// `?topup=order_…`), and Razorpay's webhook for people who close the tab
// first. Neither trusts the browser: the order and its payments are read back
// from Razorpay's API, and only orders this app opened for that account count.
import { createHmac, timingSafeEqual } from 'node:crypto'
import { APP_NAME, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, UPI_ID, UPI_NAME } from './env'
import { creditPack, creditTopUp, getAccount } from './ledger'
import type { PayConfig } from './pay'
import { captureServer } from './posthog-server'
import { type Currency, money, packById, packLabel } from './prices'

const API = 'https://api.razorpay.com/v1'

export const razorpayEnabled = () => !!RAZORPAY_KEY_ID && !!RAZORPAY_KEY_SECRET

/** What the add-credits sheet can offer, for the client. */
export function payConfig(): PayConfig {
  return { razorpay: razorpayEnabled(), upi: { id: UPI_ID, name: UPI_NAME } }
}

/** Where the buyer lands after paying. Only our own pages. */
export function returnPath(to: string | undefined, reviewId?: string): string {
  const base = to === 'jobs' || to === 'review' || to === 'saved' ? `/${to}` : '/app'
  return reviewId && base === '/review' ? `${base}?review=${encodeURIComponent(reviewId)}` : base
}

/** Tags this app's orders, so other payments on the same Razorpay account are
 *  never mistaken for a top-up. */
const APP_TAG = 'job-hunter'

export interface Order {
  id: string
  amount: number
  amount_paid: number
  currency: string
  receipt: string | null
  status: 'created' | 'attempted' | 'paid'
  notes?: Record<string, string> | unknown[] | null
}

interface Payment {
  id: string
  order_id: string | null
  amount: number
  currency: string
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed'
  method?: string
}

type Result<T> = { ok: true; data: T } | { ok: false; status: number; message: string }

async function rzp<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<Result<T>> {
  try {
    const res = await fetch(`${API}${path}`, {
      method,
      headers: {
        authorization: `Basic ${Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64')}`,
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000),
    })
    const text = await res.text()
    if (!res.ok) {
      console.error('[razorpay]', method, path, res.status, text.slice(0, 300))
      let message = `Razorpay ${res.status}`
      try {
        message = (JSON.parse(text) as { error?: { description?: string } }).error?.description ?? message
      } catch {}
      return { ok: false, status: res.status, message }
    }
    return { ok: true, data: JSON.parse(text) as T }
  } catch (err) {
    console.error('[razorpay]', method, path, err)
    return { ok: false, status: 0, message: 'network' }
  }
}

const notesOf = (order: Order): Record<string, string> =>
  order.notes && !Array.isArray(order.notes) ? (order.notes as Record<string, string>) : {}

/** What the browser needs to open the modal. */
export interface OrderView {
  key: string
  order_id: string
  amount: number
  currency: string
  name: string
  description: string
  prefill: { name: string; email: string }
  /** Our page to land on after paying; `topup=<order_id>` is added there. */
  return: string
}

/** One Order for one pack or review payment. Null when Razorpay refused. */
export async function createOrder(
  who: { sub: string; email: string; name: string },
  currency: Currency,
  amount: number,
  opts: { path: string; label: string; purpose: 'pack' | 'review'; reviewId?: string; packId?: string },
): Promise<OrderView | null> {
  // Receipts are capped at 40 characters.
  const receipt = `jh_${Date.now().toString(36)}_${crypto.randomUUID().slice(0, 8)}`
  const r = await rzp<Order>('POST', '/orders', {
    amount,
    currency: currency.toUpperCase(),
    receipt,
    notes: {
      sub: who.sub,
      app: APP_TAG,
      purpose: opts.purpose,
      label: `${APP_NAME}: ${opts.label}`,
      ...(opts.reviewId ? { review: opts.reviewId } : {}),
      ...(opts.packId ? { pack: opts.packId } : {}),
    },
  })
  if (!r.ok) {
    if (r.status === 401) console.error('[razorpay] keys refused: check RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET')
    return null
  }
  return {
    key: RAZORPAY_KEY_ID,
    order_id: r.data.id,
    amount: r.data.amount,
    currency: r.data.currency,
    name: APP_NAME,
    description: opts.label,
    prefill: { name: who.name, email: who.email },
    return: opts.path,
  }
}

/** Webhooks are signed with the webhook's own secret, over the raw body. */
export function verifyWebhook(payload: string, header: string | null, secret: string): boolean {
  if (!header || !secret) return false
  const expected = Buffer.from(createHmac('sha256', secret).update(payload).digest('hex'))
  const got = Buffer.from(header)
  return got.length === expected.length && timingSafeEqual(got, expected)
}

const METHOD_NOTE: Record<string, string> = { upi: 'UPI', card: 'card', netbanking: 'netbanking', wallet: 'wallet', emi: 'EMI', paylater: 'pay later' }

export type Settled =
  | { status: 'credited' | 'already'; sub: string; amount: number; currency: Currency; what: string }
  | { status: 'processing' }
  | { status: 'ignored'; reason: string }

/** Read an order and its payments back from Razorpay, capture a payment that
 *  is only authorized, and credit the order to the account that opened it.
 *  Safe to repeat: each order credits once. With `sub`, only that account's
 *  orders are settled. Throws on a Razorpay or ledger hiccup, so a webhook
 *  gets a 500 and retries. */
export async function settleOrder(orderId: string, opts: { sub?: string } = {}): Promise<Settled> {
  if (!/^order_[A-Za-z0-9]+$/.test(orderId)) return { status: 'ignored', reason: 'bad_order_id' }
  const o = await rzp<Order>('GET', `/orders/${orderId}`)
  if (!o.ok) {
    if (o.status === 400 || o.status === 404) return { status: 'ignored', reason: 'no_order' }
    throw new Error(`order fetch failed: ${o.message}`)
  }
  const order = o.data
  const notes = notesOf(order)
  if (notes.app !== APP_TAG || !notes.sub) return { status: 'ignored', reason: 'not_ours' }
  if (opts.sub && notes.sub !== opts.sub) return { status: 'ignored', reason: 'other_account' }
  const sub = notes.sub

  const p = await rzp<{ items: Payment[] }>('GET', `/orders/${orderId}/payments`)
  if (!p.ok) throw new Error(`payments fetch failed: ${p.message}`)
  let payment = p.data.items.find((x) => x.status === 'captured')
  if (!payment) {
    // Accounts set to capture by hand leave payments authorized; take the
    // money before crediting. Another path may capture it meanwhile: re-read.
    const authorized = p.data.items.find((x) => x.status === 'authorized')
    if (!authorized) return p.data.items.some((x) => x.status === 'created') ? { status: 'processing' } : { status: 'ignored', reason: 'unpaid' }
    const c = await rzp<Payment>('POST', `/payments/${authorized.id}/capture`, { amount: authorized.amount, currency: authorized.currency })
    const after = c.ok ? c.data : await rzp<Payment>('GET', `/payments/${authorized.id}`).then((r) => (r.ok ? r.data : authorized))
    if (after.status !== 'captured') return { status: 'processing' }
    payment = after
  }

  const account = await getAccount(sub)
  if (!account) {
    console.error('[topup] no account for a paid order', JSON.stringify({ sub, order: orderId }))
    return { status: 'ignored', reason: 'no_account' }
  }
  const currency = payment.currency.toLowerCase()
  if (currency !== account.currency || payment.amount !== order.amount) {
    console.error('[topup] payment does not match its order, not credited', JSON.stringify({ sub, order: orderId, paid: payment.amount, due: order.amount, currency, account: account.currency }))
    return { status: 'ignored', reason: 'mismatch' }
  }
  const amount = payment.amount

  // A pack: emails + deep searches, at exactly the pack's price.
  if (notes.purpose === 'pack') {
    const pack = packById(notes.pack)
    if (!pack || pack.price[account.currency] !== amount) {
      console.error('[topup] pack does not match what was paid, not credited', JSON.stringify({ sub, order: orderId, pack: notes.pack, paid: amount }))
      return { status: 'ignored', reason: 'pack_mismatch' }
    }
    const { credited } = await creditPack(sub, orderId, pack, amount)
    if (credited) {
      console.log('[topup] pack', JSON.stringify({ sub, pack: pack.id, amount, currency: account.currency, order: orderId, payment: payment.id, method: payment.method }))
      await captureServer('pack_bought', account.email, { pack: pack.id, amount, currency: account.currency, provider: 'razorpay', method: payment.method })
    }
    return { status: credited ? 'credited' : 'already', sub, amount, currency: account.currency, what: packLabel(pack) }
  }

  // Money: a review payment.
  const note = `Top-up (${METHOD_NOTE[payment.method ?? ''] ?? 'Razorpay'})`
  const { credited } = await creditTopUp(sub, orderId, amount, note)
  if (credited) {
    console.log('[topup]', JSON.stringify({ sub, amount, currency: account.currency, order: orderId, payment: payment.id, method: payment.method }))
    await captureServer(notes.purpose === 'review' ? 'review_paid' : 'credits_bought', account.email, { amount, currency: account.currency, provider: 'razorpay', method: payment.method })
  }
  return { status: credited ? 'credited' : 'already', sub, amount, currency: account.currency, what: money(amount, account.currency) }
}

/** Back from Razorpay's modal on one of our pages: credit now rather than
 *  wait for the webhook. Only the account that started the payment can
 *  settle it. Returns the line to show, or null when there is nothing to say. */
export async function settleReturn(sub: string, topup: string | undefined): Promise<string | null> {
  if (!topup?.startsWith('order_') || !razorpayEnabled()) return null
  const settled = await settleOrder(topup, { sub }).catch((err) => {
    console.error('[topup] razorpay return credit failed', err)
    return { status: 'processing' } as const
  })
  if (settled.status === 'credited' || settled.status === 'already') return `${settled.what} added to your account.`
  if (settled.status === 'processing') return 'Your payment is still processing. Your account updates when it clears.'
  return null
}
