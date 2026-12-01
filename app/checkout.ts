'use client'

// Start a payment from the browser. The server picks the way: Stripe answers
// with a page to go to; Razorpay answers with an order, and its modal opens
// right here. After a Razorpay payment we land on our own page with
// `?topup=<order_id>`, exactly like coming back from Stripe, so the page
// credits it and says so (lib/stripe.ts settleReturn).

const SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js'

interface RazorpayResponse { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }
interface RazorpayFailure { error?: { description?: string } }
interface RazorpayInstance {
  open(): void
  on(event: 'payment.failed', cb: (r: RazorpayFailure) => void): void
}
declare global {
  interface Window { Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance }
}

interface OrderView {
  key: string
  order_id: string
  amount: number
  currency: string
  name: string
  description: string
  prefill: { name: string; email: string }
  return: string
}

let loading: Promise<boolean> | null = null
function loadScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false)
  if (window.Razorpay) return Promise.resolve(true)
  loading ??= new Promise((resolve) => {
    const s = document.createElement('script')
    s.src = SCRIPT
    s.async = true
    s.onload = () => resolve(!!window.Razorpay)
    s.onerror = () => {
      loading = null
      resolve(false)
    }
    document.body.appendChild(s)
  })
  return loading
}

/** 'left': we are on our way to another page, keep the spinner. 'cancelled':
 *  the buyer closed the modal (with a line to show when it may matter).
 *  'failed': show the message. */
export type CheckoutResult = { status: 'left' } | { status: 'cancelled'; message?: string } | { status: 'failed'; message: string }

/** A UPI QR payment that reaches Razorpay after its window was closed is
 *  refunded by Razorpay ("the checkout order associated to the QR is
 *  closed"), and UPI apps often say "paid" seconds before Razorpay hears it. */
const CLOSED_EARLY =
  'Payment window closed. If your UPI app already shows this as paid, Razorpay returns that money on its own within 5-7 days. Try again and keep the window open until it says paid.'

/** Ask our server whether a closed modal's order got paid after all. */
async function checkOrder(orderId: string): Promise<'paid' | 'processing' | 'unpaid'> {
  try {
    const res = await fetch('/api/razorpay/check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ order_id: orderId }) })
    const j = (await res.json()) as { ok: boolean; data?: { status: 'paid' | 'processing' | 'unpaid' } }
    return j.ok && j.data ? j.data.status : 'unpaid'
  } catch {
    return 'unpaid'
  }
}

const FAILED = 'Could not open the payment page. Try again.'

export async function startCheckout(body: { pack: string; return: string } | { review_id: string; return: string }): Promise<CheckoutResult> {
  // Warm the script while the server makes the order; Stripe never needs it.
  const script = loadScript()
  let j: { ok: boolean; message?: string; data?: { url?: string; razorpay?: OrderView } }
  try {
    const res = await fetch('/api/checkout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    if (res.status === 401) {
      window.location.href = '/'
      return { status: 'left' }
    }
    j = await res.json()
  } catch {
    return { status: 'failed', message: FAILED }
  }
  if (!j.ok) return { status: 'failed', message: j.message ?? FAILED }
  if (j.data?.url) {
    window.location.href = j.data.url
    return { status: 'left' }
  }
  const o = j.data?.razorpay
  if (!o) return { status: 'failed', message: FAILED }
  if (!(await script) || !window.Razorpay) return { status: 'failed', message: 'Could not load the payment window. Check your connection, or turn off an ad blocker, and try again.' }
  const Razorpay = window.Razorpay

  return new Promise<CheckoutResult>((resolve) => {
    // Razorpay keeps the modal open after a failed attempt so the buyer can
    // try another way; only closing it ends the attempt.
    let lastError: string | null = null
    let done = false
    const openedAt = Date.now()
    const finish = (r: CheckoutResult) => {
      if (done) return
      done = true
      resolve(r)
    }
    // Back to our page with the order: the page credits it and says so.
    const back = (orderId: string) => {
      const join = o.return.includes('?') ? '&' : '?'
      window.location.href = `${o.return}${join}topup=${encodeURIComponent(orderId)}`
      finish({ status: 'left' })
    }
    const rzp = new Razorpay({
      key: o.key,
      order_id: o.order_id,
      amount: o.amount,
      currency: o.currency,
      name: o.name,
      description: o.description,
      prefill: o.prefill,
      theme: { color: '#1e2f96' },
      handler: (r: RazorpayResponse) => back(r.razorpay_order_id || o.order_id),
      modal: {
        // Only the X (with Razorpay's own "exit?" check) closes it: a stray
        // Esc while the bank is still confirming would cost the payment.
        escape: false,
        backdropclose: false,
        confirm_close: true,
        ondismiss: async () => {
          // A payment may have landed on the order as the window closed.
          const status = await checkOrder(o.order_id)
          if (status !== 'unpaid') return back(o.order_id)
          if (lastError) return finish({ status: 'failed', message: lastError })
          // Long enough to have scanned and paid: say what happens to it.
          finish({ status: 'cancelled', message: Date.now() - openedAt > 20000 ? CLOSED_EARLY : undefined })
        },
      },
    })
    rzp.on('payment.failed', (r) => {
      lastError = r.error?.description ? `Payment failed: ${r.error.description}` : 'The payment failed. Nothing was charged.'
    })
    rzp.open()
  })
}
