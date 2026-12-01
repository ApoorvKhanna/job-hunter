// How an account pays online, for the server and the browser alike. Every
// account pays in Razorpay's modal on our page: rupee accounts by UPI or card,
// dollar accounts by card. With Razorpay off, rupee accounts get the manual
// UPI QR and dollar accounts cannot pay.
import type { Currency } from './prices'

export interface PayConfig { razorpay: boolean; upi: { id: string; name: string } }

/** "by UPI or card", for the pay button. */
export function payWays(currency: Currency): string {
  return currency === 'inr' ? 'by UPI or card' : 'by card'
}
