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
 *  the buyer closed the modal. 'failed': show the message. */
export type CheckoutResult = { status: 'left' } | { status: 'cancelled' } | { status: 'failed'; message: string }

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
    const finish = (r: CheckoutResult) => {
      if (done) return
      done = true
      resolve(r)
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
      handler: (r: RazorpayResponse) => {
        const join = o.return.includes('?') ? '&' : '?'
        window.location.href = `${o.return}${join}topup=${encodeURIComponent(r.razorpay_order_id || o.order_id)}`
        finish({ status: 'left' })
      },
      modal: {
        ondismiss: () => finish(lastError ? { status: 'failed', message: lastError } : { status: 'cancelled' }),
      },
    })
    rzp.on('payment.failed', (r) => {
      lastError = r.error?.description ? `Payment failed: ${r.error.description}` : 'The payment failed. Nothing was charged.'
    })
    rzp.open()
  })
}
