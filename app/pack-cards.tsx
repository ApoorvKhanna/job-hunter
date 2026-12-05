import type { ReactNode } from 'react'
import { PACKS, type Currency, type Pack, money } from '@/lib/prices'

/** The pack we recommend: the middle one. */
export const RECOMMENDED: Pack['id'] = 'm'

/** About what one email costs in a pack, rounded to the rupee or cent. */
export function perEmail(p: Pack, c: Currency): string {
  const each = p.price[c] / p.emails
  return money(c === 'inr' ? Math.round(each / 100) * 100 : Math.round(each), c)
}

/** The three email packs, the same on the home page and Pricing: what each
 *  costs, what one email works out to, and one action from the caller. */
export function PackCards({ currency, action }: { currency: Currency; action: (p: Pack) => ReactNode }) {
  return (
    <div className="plans">
      {PACKS.map((p) => {
        const top = p.id === RECOMMENDED
        return (
          <section key={p.id} className={`plan${top ? ' top' : ''}`} aria-label={`${p.emails} emails`}>
            <div className="plan-head">
              <b>{p.emails} email IDs</b>
              {top ? <span className="plan-flag">Recommended</span> : null}
            </div>
            <div className="plan-price">{money(p.price[currency], currency)}</div>
            <div className="plan-each">about {perEmail(p, currency)} an email · {p.deep} deep searches</div>
            <div className="plan-action">{action(p)}</div>
          </section>
        )
      })}
    </div>
  )
}
