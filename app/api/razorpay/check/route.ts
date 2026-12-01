// The browser asks this when the Razorpay window closes without our handler
// firing: did a payment land on the order anyway? Settles it if so (credits
// once, like every other path). Only the account that opened the order can
// ask about it.
import { NextResponse } from 'next/server'
import { settleOrder } from '@/lib/razorpay'
import { readJson } from '@/lib/route'
import { readSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const session = await readSession()
  if (!session) return NextResponse.json({ ok: false, code: 'signed_out', message: 'Please sign in again.' }, { status: 401 })
  const body = await readJson<{ order_id?: string }>(req)
  const settled = await settleOrder(String(body.order_id ?? ''), { sub: session.sub }).catch((err) => {
    console.error('[razorpay] check failed', err)
    return null
  })
  const status = !settled || settled.status === 'ignored' ? 'unpaid' : settled.status === 'processing' ? 'processing' : 'paid'
  return NextResponse.json({ ok: true, data: { status } })
}
