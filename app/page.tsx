import { redirect } from 'next/navigation'
import { GOOGLE_CLIENT_ID } from '@/lib/env'
import { visitorCurrency } from '@/lib/ledger'
import { PACKS, REVIEW_PRICE, money } from '@/lib/prices'
import { readSession } from '@/lib/session'
import { faq } from '@/lib/faq'
import { NAMES } from '@/lib/names'
import { PackCards, perEmail } from './pack-cards'
import FaqList from './faq-list'
import SiteNav, { GoogleButton } from './site-nav'
import { StartButton } from './start-button'

export const dynamic = 'force-dynamic'

const ERRORS: Record<string, string> = {
  access_denied: 'You cancelled the Google sign-in.',
  state_mismatch: 'That sign-in link expired. Try again.',
  google_failed: 'Google did not confirm your account. Try again.',
  not_configured: 'Sign-in is not set up yet.',
  one_per_network: 'One account per network. Sign in with the Google account you first used here.',
  blocked: 'This account is not able to use Job Hunter.',
}

// The public home page (structure from the 2026-12-05 market research): what
// it does and what it costs in the first screen, the four steps, the resume
// score and review, job alerts, prices, what Job Hunter is not, questions.
export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await readSession()
  if (session) redirect('/app')
  const { error } = await searchParams
  const c = await visitorCurrency()
  const m = (n: number) => money(n, c)
  const cheapest = PACKS.reduce((a, b) => (b.price[c] / b.emails < a.price[c] / a.emails ? b : a))
  const ready = !!GOOGLE_CLIENT_ID

  return (
    <main className="site">
      <SiteNav ready={ready} />

      <section className="lp-hero">
        <div className="lp-hero-text">
          <h1>Find jobs that fit your resume, and email the HR who&rsquo;s hiring.</h1>
          <p className="lp-sub">
            Upload your resume once. Job Hunter finds matching openings, the HR and hiring managers at each company, their email ID, and writes your note. You
            pay only for the email IDs we find.
          </p>
          {error ? <div className="notice err">{ERRORS[error] ?? `Sign-in failed (${error}).`}</div> : null}
          <div className="lp-cta">
            <StartButton href="/api/auth/google/start" size="section" from="hero">
              Get started
            </StartButton>
          </div>
          <p className="lp-fine">
            Sign in with Google. Free: job search, HR contacts, cold emails, resume score and job alerts. Email IDs from {perEmail(cheapest, c)} each, only when found
            {c === 'inr' ? ', by UPI or card' : ''}.
          </p>
        </div>
        <Example />
      </section>

      <section className="lp-section" id="how" aria-labelledby="how-title">
        <h2 id="how-title">How it works</h2>
        <ol className="lp-steps">
          <li>
            <b>Upload your resume</b>
            <span>PDF or DOCX. We read it and suggest job titles from your experience.</span>
            <i>Free</i>
          </li>
          <li id="job-search">
            <b>{NAMES.matches}</b>
            <span>Recent openings for those titles, in your city, anywhere in India, abroad or remote.</span>
            <i>Free</i>
          </li>
          <li id="hr-email">
            <b>{NAMES.hr}</b>
            <span>The people at each company who hire for the role, with their LinkedIn. Then their work email ID.</span>
            <i>Free, then 1 credit an email</i>
          </li>
          <li>
            <b>{NAMES.outreach}</b>
            <span>A short note written from your resume and the posting. You send it from your own email.</span>
            <i>Free</i>
          </li>
        </ol>
      </section>

      <section className="lp-section" id="resume-score" aria-labelledby="score-title">
        <h2 id="score-title">Know how your resume reads</h2>
        <div className="lp-two">
          <article className="lp-card">
            <h3>{NAMES.score}</h3>
            <p>A score out of 100, and a heatmap of where a recruiter&rsquo;s eye lands in the first six seconds: what they see and the strong points they skip.</p>
            <span className="lp-price">Free</span>
          </article>
          <article className="lp-card">
            <h3>{NAMES.review}</h3>
            <p>
              Your LinkedIn, GitHub, X and website checked against up to three target roles: your fit, the gaps, the keywords you&rsquo;re missing, and a rewritten
              headline, summary and bullets.
            </p>
            <span className="lp-price">{m(REVIEW_PRICE[c])}, once</span>
          </article>
        </div>
      </section>

      <section className="lp-section" id="job-alerts" aria-labelledby="alerts-title">
        <div className="lp-band">
          <div>
            <h2 id="alerts-title">{NAMES.alerts}</h2>
            <p>New openings for your job titles in your inbox every Monday morning, free. Turn them on after your first search, and stop them with one click.</p>
          </div>
          <GoogleButton ready={ready} label="Get job alerts" />
        </div>
      </section>

      <section className="lp-section" id="pricing" aria-labelledby="pricing-title">
        <h2 id="pricing-title">Pricing</h2>
        <p className="lp-lead">Buy email credits once and use them whenever you like. One credit reveals one HR email ID; if we don&rsquo;t find it, you keep the credit.</p>
        <PackCards currency={c} action={() => <GoogleButton ready={ready} label="Start free" small />} />
        <p className="lp-fine center">
          No subscription. Credits never expire. {c === 'inr' ? 'Pay by UPI or card through Razorpay.' : 'Pay by card through Razorpay.'}{' '}
          <a href="/pricing">See every price</a>
        </p>
      </section>

      <section className="lp-section" aria-labelledby="not-title">
        <h2 id="not-title">What Job Hunter is not</h2>
        <ul className="lp-not">
          <li>
            <b>Not a placement agency.</b> We don&rsquo;t promise interviews or jobs, and we never ask for money to apply on your behalf.
          </li>
          <li>
            <b>Not a mass mailer.</b> We never send email for you. You copy the note and send it yourself, to one person at a time.
          </li>
          <li>
            <b>Not reading your mail.</b> Google sign-in only shares your name and email address.
          </li>
        </ul>
      </section>

      <section className="lp-section" id="faq" aria-labelledby="faq-title">
        <h2 id="faq-title">Questions</h2>
        <FaqList items={faq(c)} />
      </section>

      <section className="lp-end">
        <h2>Find the role, and the person hiring for it.</h2>
        <StartButton href="/api/auth/google/start" size="section" from="end">
          Get started
        </StartButton>
      </section>

      <footer className="site-foot small muted">
        <span>Job Hunter</span>
        <a href="/pricing">Pricing</a>
        <a href="#faq">Questions</a>
      </footer>
    </main>
  )
}

/** One result, start to finish, as it appears in the app. */
function Example() {
  return (
    <aside className="lp-example" aria-label="An example result">
      <div className="ex-row">
        <span className="ex-k">Job match</span>
        <span className="ex-v">Senior Product Manager, Payments</span>
        <span className="ex-m">A Series B fintech · Bengaluru · posted 3 days ago</span>
      </div>
      <div className="ex-row">
        <span className="ex-k">Hiring manager</span>
        <span className="ex-v">Priya S., Head of Product</span>
        <span className="ex-m">with her LinkedIn</span>
      </div>
      <div className="ex-row">
        <span className="ex-k">Email ID</span>
        <span className="ex-mail">priya.s@••••••••.com</span>
      </div>
      <div className="ex-row">
        <span className="ex-k">Your note</span>
        <span className="ex-note">&ldquo;Hi Priya, I led the UPI AutoPay rollout at my last company and took mandate success from 61% to 84%…&rdquo;</span>
      </div>
      <p className="ex-cap">An example with the details changed.</p>
    </aside>
  )
}
