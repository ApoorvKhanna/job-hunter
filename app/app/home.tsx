'use client'

import { useState } from 'react'
import Credits, { type PayConfig } from '../credits'
import Header from '../header'
import Icon from '../icons'
import { type Currency, LEGACY_EMAIL_PRICE, REVIEW_PRICE, type Wallet, money } from '@/lib/prices'
import { NAMES } from '@/lib/names'

// Home after sign-in: the three things Job Hunter does, each with where you
// left off, and your email credits. Same flows behind every card.
export default function Home({
  email,
  firstName,
  wallet: startWallet,
  currency,
  pay,
  notice,
  counts,
  lastReview,
  alert,
  openCredits,
}: {
  email: string
  firstName: string
  wallet: Wallet
  currency: Currency
  pay: PayConfig
  notice: string | null
  counts: { jobs: number; drafts: number; contacts: number; reviews: number }
  lastReview: { id: string; at: string; roles: string[]; overall: number | null } | null
  /** The search your weekly job alert runs, when it is on. */
  alert: string | null
  openCredits?: boolean
}) {
  const [wallet, setWallet] = useState(startWallet)
  const [credits, setCredits] = useState(!!openCredits)
  const m = (n: number) => money(n, currency)
  const emailsNow = wallet.emails + Math.floor(wallet.balance / LEGACY_EMAIL_PRICE[currency])
  const started = counts.jobs + counts.drafts + counts.contacts > 0

  return (
    <main className="wrap wide">
      <Header active="home" email={email} wallet={wallet} currency={currency} onRecharge={() => setCredits(true)} />
      {notice ? <div className="notice ok">{notice}</div> : null}
      {credits ? <Credits currency={currency} wallet={wallet} pay={pay} returnTo="app" onClose={() => setCredits(false)} onCredited={(balance) => setWallet((w) => ({ ...w, balance }))} /> : null}

      <h1 className="home-title">{firstName ? `${firstName}, what` : 'What'} do you want to do today?</h1>

      {emailsNow === 0 ? (
        <div className="credit-strip">
          <span>You have no email credits. Job search, HR contacts and notes stay free.</span>
          <button className="btn sm" onClick={() => setCredits(true)}>
            Buy email credits
          </button>
        </div>
      ) : null}

      <div className="home-grid">
        <a className="home-card" href="/jobs">
          <span className="home-card-head">
            <Icon name="search" size={20} weight={600} />
            <b>{NAMES.jobSearch}</b>
          </span>
          <span className="home-card-body">Job matches for your resume, the HR and hiring managers at each company, their email ID, and a note to send.</span>
          <span className="home-card-meta">Free to search · 1 credit per email ID found</span>
          {started ? (
            <span className="home-card-past">
              {counts.jobs} saved jobs · {counts.contacts} email IDs · {counts.drafts} notes
            </span>
          ) : null}
          <span className="btn">{started ? 'New search' : 'Start a job search'}</span>
        </a>

        <a className="home-card" href="/review">
          <span className="home-card-head">
            <Icon name="eye" size={20} weight={600} />
            <b>{NAMES.score}</b>
          </span>
          <span className="home-card-body">
            Your score out of 100 and where a recruiter&rsquo;s eye lands in the first six seconds.
          </span>
          <span className="home-card-meta">Free · full review {m(REVIEW_PRICE[currency])}</span>
          {lastReview ? (
            <span className="home-card-past">
              Last score{lastReview.overall != null ? `: ${lastReview.overall}/100` : ''} for {lastReview.roles.join(', ')}
            </span>
          ) : null}
          <span className="btn">{lastReview ? 'Check again' : 'Check my resume'}</span>
        </a>

        <a className="home-card" href="/jobs">
          <span className="home-card-head">
            <Icon name="mail" size={20} weight={600} />
            <b>{NAMES.alerts}</b>
          </span>
          <span className="home-card-body">
            {alert ? `New openings for ${alert}, every Monday morning.` : 'New openings for your job titles in your inbox every Monday morning.'}
          </span>
          <span className="home-card-meta">{alert ? 'On' : 'Free · turn on from your search results'}</span>
          <span className="btn">{alert ? 'Change alerts' : 'Set up alerts'}</span>
        </a>
      </div>

      <p className="footer">
        Your jobs, email IDs, notes and reviews are saved and free to reopen. <a href="/saved">Saved</a>
      </p>
    </main>
  )
}
