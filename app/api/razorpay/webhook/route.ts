// Razorpay calls this when a payment goes through, so a pack or review
// payment is credited even if the buyer closed the tab before coming back to
// our page. In the Razorpay Dashboard (Accounts & Settings, Webhooks) point a
// webhook at https://<host>/api/razorpay/webhook with the events
// payment.captured and order.paid (add payment.authorized if payments are
// captured by hand), and put its secret in RAZORPAY_WEBHOOK_SECRET.
import { NextResponse } from 'next/server'
import { RAZORPAY_WEBHOOK_SECRET } from '@/lib/env'
import { settleOrder, verifyWebhook } from '@/lib/razorpay'

export const dynamic = 'force-dynamic'

const CREDIT_ON = new Set(['payment.captured', 'payment.authorized', 'order.paid'])

export async function POST(req: Request) {
  const payload = await req.text()
  if (!verifyWebhook(payload, req.headers.get('x-razorpay-signature'), RAZORPAY_WEBHOOK_SECRET)) {
    return NextResponse.json({ ok: false, code: 'bad_signature' }, { status: 400 })
  }
  const event = JSON.parse(payload) as {
    event?: string
    payload?: { payment?: { entity?: { order_id?: string | null } }; order?: { entity?: { id?: string } } }
  }
  const orderId = event.payload?.order?.entity?.id ?? event.payload?.payment?.entity?.order_id
  if (event.event && CREDIT_ON.has(event.event) && orderId) {
    try {
      await settleOrder(orderId)
    } catch (err) {
      // A 500 makes Razorpay retry, which is what we want for a ledger hiccup.
      console.error('[topup] razorpay webhook credit failed', err)
      return NextResponse.json({ ok: false }, { status: 500 })
    }
  }
  return NextResponse.json({ received: true })
}
