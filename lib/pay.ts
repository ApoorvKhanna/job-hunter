// Which way an account pays online, for the server and the browser alike.
// Rupee accounts pay through Razorpay (UPI and cards, on our page); dollar
// accounts, and rupee accounts while Razorpay is off, through Stripe's page.
import type { Currency } from './prices'

export interface PayConfig { stripe: boolean; razorpay: boolean; upi: { id: string; name: string } }

export type PayBy = 'razorpay' | 'stripe' | null

export function payBy(pay: Pick<PayConfig, 'stripe' | 'razorpay'>, currency: Currency): PayBy {
  if (currency === 'inr' && pay.razorpay) return 'razorpay'
  return pay.stripe ? 'stripe' : null
}

/** "by UPI or card", for the pay button. */
export function payWays(currency: Currency): string {
  return currency === 'inr' ? 'by UPI or card' : 'by card'
}

/** "Razorpay" or "Stripe", for the line under the button. */
export function payName(by: PayBy): string {
  return by === 'razorpay' ? 'Razorpay' : 'Stripe'
}
