import type { Metadata } from 'next'
import { GOOGLE_CLIENT_ID } from '@/lib/env'
import { visitorCurrency } from '@/lib/ledger'
import { DAILY, REVIEW_PRICE, money } from '@/lib/prices'
import { readSession } from '@/lib/session'
import { faq } from '@/lib/faq'
import { NAMES } from '@/lib/names'
import { PackCards } from '../pack-cards'
import FaqList from '../faq-list'
import SiteNav, { GoogleButton } from '../site-nav'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Pricing · Job Hunter',
  description: 'Job search, HR contacts, cold emails, resume score and job alerts are free. Pay only for HR email IDs we find, from email packs that never expire.',
}

export default async function Pricing() {
  const session = await readSession()
  const c = await visitorCurrency()
  const m = (n: number) => money(n, c)
  const ready = !!GOOGLE_CLIENT_ID
  const rows: Array<[string, string, string]> = [
    ['Reading your resume', 'Free', 'PDF, DOCX or pasted text'],
    [NAMES.jobSearch, 'Free', `${DAILY.free.jobs} searches a day, ${DAILY.paid.jobs} once you have bought a pack`],
    [NAMES.hr, 'Free', 'The people at each company, with their LinkedIn'],
    [NAMES.emailId, '1 credit', 'Only when we find the email'],
    [NAMES.outreach, 'Free', 'Written from your resume and the posting'],
    [NAMES.deep, '1 deep search', 'A second, larger job database; included in every pack'],
    [NAMES.score, 'Free', `${DAILY.free.preview} a day`],
    [NAMES.review, m(REVIEW_PRICE[c]), 'Paid once; refunded if it doesn’t complete'],
    [NAMES.alerts, 'Free', 'Every Monday, stop with one click'],
  ]
  return (
    <main className="site">
      <SiteNav ready={ready} signedIn={!!session} />
      <header className="page-head">
        <h1>Pricing</h1>
        <p>Most of Job Hunter is free. You pay for the HR email IDs we find, from packs you buy once.</p>
      </header>

      <PackCards
        currency={c}
        action={(p) =>
          session ? (
            <a className={`btn${p.id === 'm' ? '' : ' ghost'}`} href="/app?credits=1">
              Buy in the app
            </a>
          ) : (
            <GoogleButton ready={ready} label="Start free" small />
          )
        }
      />
      <p className="lp-fine center">
        One credit reveals one HR email ID; if we don&rsquo;t find it, you keep the credit. No subscription, credits never expire.{' '}
        {c === 'inr' ? 'UPI or card through Razorpay.' : 'Card through Razorpay.'}
      </p>

      <section className="lp-section" aria-labelledby="every-title">
        <h2 id="every-title">Every price</h2>
        <div className="price-list">
          {rows.map(([what, price, note]) => (
            <div key={what} className="price-row">
              <span className="pr-what">{what}</span>
              <span className="pr-price">{price}</span>
              <span className="pr-note">{note}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="lp-section" aria-labelledby="faq-title">
        <h2 id="faq-title">Questions</h2>
        <FaqList items={faq(c)} open={2} />
      </section>

      <footer className="site-foot small muted">
        <span>Job Hunter</span>
        <a href="/">Home</a>
        <a href="/#faq">Questions</a>
      </footer>
    </main>
  )
}
