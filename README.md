# Job Hunter

Two ways in:

- **Job hunt.** Upload a resume. Get matching postings, the people hiring at
  each company, their email, and a short note to send. Everything is free
  within a daily allowance except the email, which costs one email credit,
  used only when an address comes back. The first email is free.
- **Resume and profile review.** A free 6-second scan (the heatmap and a
  score), then one price for the full review. A heatmap of where a recruiter's
  eye lands on the resume in the first seconds, a check of the user's
  LinkedIn, X, GitHub and website against the roles they want, fit and gaps
  per role, rewritten lines and a 7-day plan. Saved to the account.

India pays in rupees (UPI or card) through Razorpay, everyone else in US
dollars (card) through Stripe. An account's currency is fixed at sign-up from the visitor's
country (`x-vercel-ip-country`).

Live: https://thejobhunter.in (the old job-hunter-in.vercel.app address redirects there)

## How it is built

- Next.js 15, no database server. Each user's balance and history is one
  private JSON blob in Vercel Blob (`users/<google-sub>.json`), written with
  optimistic ETag checks.
- Sign in with Google (plain OAuth 2.0, no auth library). Identity lives in
  one AES-GCM encrypted cookie.
- Jobs come from a two-source cascade. JSearch (OpenWeb Ninja on RapidAPI,
  Google Jobs underneath) carries every free search, at roughly 1/100th the
  per-job cost. When it returns fewer than 10 fresh matches the page offers a
  deep search: TheirStack tops the page up inside the same date window, and
  one of the account's deep searches is used whenever that call goes through
  (it bills per call, results or not); a failed call gives it back. Free
  searches never call TheirStack. Contacts and drafting run through a metered
  backend behind one operator key. The user never sees either backend.
- Every search logs per-source counts (`[jobs] {"jsearch":7,"theirstack":4,…}`),
  which is the raw data for comparing source depth on identical queries.
- Note on coverage: JSearch does not reliably index naukri.com. If naukri
  turns out to carry a real share of Indian matches, the fix is a
  naukri-specific source or keeping TheirStack for India queries. An Indeed
  scraper does not close that gap; it is a different pool of employers.
- Email packs (and review payments) are paid in the account's currency, over
  plain REST (no SDKs). Rupee accounts: a Razorpay Order, paid in Razorpay's
  modal on our page (`app/checkout.ts` loads checkout.js on first use); the
  modal sends the buyer back to the same page with `?topup=<order_id>`.
  A UPI QR payment that reaches Razorpay after its window was closed is
  refunded by Razorpay on its own ("the checkout order associated to the QR
  is closed"), so the modal ignores Esc and outside clicks, the sheet asks
  UPI payers to keep it open, and closing it checks the order before giving up.
  Dollar accounts (and rupee ones while Razorpay is off): Stripe Checkout,
  back with `?topup=<session_id>`. Payment methods are not listed in code;
  each Dashboard decides them. The return page and each provider's webhook
  credit through one path that reads the payment back from the provider and
  credits each order or session once.
- Without Razorpay or Stripe keys, rupee accounts fall back to the old manual UPI flow (pay
  the QR, type the UTR, auto-credit under a daily cap, the rest approved on
  `/admin?token=…`).
- The review: the browser renders the PDF (page images plus every text item's
  position) and nothing leaves it until the user starts. The server groups the
  text into visual lines and charges the price up front. It then runs three
  things in parallel and refunds automatically if the run fails or stalls:
  the eye scan (a vision model looking at the page, falling back to the text
  layout, then to layout rules), the profile reads, and a two-part evaluation.
  Reviews live in `reviews/<sub>/<id>.json` plus page images.

## Prices

In `lib/prices.ts`. One price in the job hunt: the email. The rest is free
within a daily allowance per account, which bounds what a non-paying account
can cost (about 30¢ a day if it uses everything, about 5¢ for a typical
visitor). The one expensive call, the deep job source (TheirStack, 40¢), is
never free: it runs only on a deep search, which comes in packs and is used
whenever the call goes through.

| Free each day | Never paid | Has paid |
| --- | --- | --- |
| Resume reads | 10 | 20 |
| Job searches (cheap source) | 3 | 15 |
| Company lookups (the people hiring) | 5 | 30 |
| Drafts | 5 | 60 |
| Review scans | 1 | 3 |

| Packs (never expire) | India | Everyone else |
| --- | --- | --- |
| 8 emails + 2 deep searches | ₹149 | $5 |
| 30 emails + 8 deep searches | ₹499 | $10 |
| 70 emails + 20 deep searches | ₹999 | $20 |

New accounts get 1 free email (one account per network). The full review is
₹479 / $9, paid from the money balance or straight through Stripe. Accounts
holding money from before packs (old top-ups, manual UPI, the old welcome
credit) spend it on emails at ₹20 / $0.36 each, and on reviews.

PostHog events for the funnel: `paywall_shown` (with `reason`),
`checkout_opened`, `search_done`, `email_found`, `review_preview`,
`alert_on`, `alert_off`.

A review costs roughly 10 to 15¢ in backend calls (the free scan about 4¢ of it, and a paid run reuses it): the model (scan plus
evaluation) and up to 1¢ to 4¢ per profile read.

## Weekly job alerts

Opt-in only. On the results step a switch, "Email me new matches every
Monday", saves that search (titles, country, remote) to
`alerts/<sub>.json`; it is off until the user turns it on. One search per
user: turning it on for another search replaces the old one.

A Vercel cron (`vercel.json`, `30 3 * * 1`, Monday 09:00 IST) calls
`/api/cron/alerts` with `Bearer $CRON_SECRET`; without `CRON_SECRET` set the
route refuses every request. For each alert that is on, it searches the last
7 days on the cheap source only (never TheirStack), drops postings already
sent (`sentJobIds`, the last 200), and sends one email with up to 8 postings
and a "Find who's hiring" link to `/jobs`. No new postings, no email. It runs
5 at a time, at most 250 alerts per run, least recently written first, and
logs `[alerts] run {checked, sent, skipped, failed, deferred, …}`. A second
run in the same week sends nothing twice.

Every email carries a one-click unsubscribe link,
`/api/alerts/unsubscribe?u=<sub>&t=<HMAC of the sub under SESSION_SECRET>`,
that needs no sign-in. Rotating `SESSION_SECRET` invalidates the links in
emails already sent (and signs everyone out).

Cost per opted-in user per week: one search (about 1¢, capped at 2¢), plus
one mail send only when there is something new (capped at 2¢).

## Setup

Environment variables (all on Vercel → Settings → Environment Variables):

| Name | What |
| --- | --- |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | A Google OAuth web client with redirect URI `https://<host>/api/auth/google/callback` |
| `PROVIDER_API_KEY` | The operator's data-backend key (contacts, drafting, and the jobs fallback) |
| `JSEARCH_API_KEY` | OpenWeb Ninja direct API key (`ak_…`) for JSearch. Set it and jobs switch to the cheap source. |
| `SESSION_SECRET` | 32+ random characters |
| `APP_URL` | `https://<host>`, no trailing slash |
| `BLOB_READ_WRITE_TOKEN` | From the connected Vercel Blob store |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Razorpay live API key (Dashboard, Account & Settings, API keys). Rupee payments go through Razorpay once both are set; never put test keys on production |
| `RAZORPAY_WEBHOOK_SECRET` | Secret of a Razorpay webhook at `<APP_URL>/api/razorpay/webhook` for `payment.captured` and `order.paid`. Without it, a payment still credits when the buyer lands back on our page, but not if they close the tab first |
| `STRIPE_SECRET_KEY` | Stripe secret key, for dollar accounts. Payments stay off for them until both Stripe variables are set |
| `STRIPE_WEBHOOK_SECRET` | Signing secret of a webhook endpoint at `<APP_URL>/api/stripe/webhook` for `checkout.session.completed` and `checkout.session.async_payment_succeeded` |
| `REVIEW_MODEL` | Optional. Vision-capable model on the provider's router for the review. Default `anthropic/claude-sonnet-4.5` |
| `GITHUB_TOKEN` | Optional. Lifts GitHub's 60-an-hour unauthenticated limit for profile reads |
| `DEFAULT_CURRENCY` | Optional, `inr` (default) or `usd`: the currency for new accounts when the country is unknown (local dev) |
| `UPI_ID`, `UPI_NAME` | Manual UPI fallback, e.g. `name@upi`. Only shown while Razorpay and Stripe are both off |
| `AUTO_CREDIT_INR_PER_DAY` | Manual UPI: instant credit per account per day. Default 99 |
| `ADMIN_TOKEN` | Guards `/admin` and the recharge approval API |
| `CRON_SECRET` | 16+ random characters. Vercel sends it to `/api/cron/alerts` as `Bearer …`; unset, the weekly job email never runs |
| `VAAYA_CUSTOMERS_ENABLED` | `true` to give every login its own wallet on the backend (see below). Off by default. |
| `VAAYA_OWNER_KEY` | The account's primary, unrestricted key. Only used to create, fund and mint tokens for customers; the backend refuses capped keys there. |
| `CUSTOMER_BUDGET_CENTS`, `CUSTOMER_WELCOME_CENTS` | Per-user spend ceiling and first funding, in US cents. Defaults 500 and 49. |

### Per-user wallets

With `VAAYA_CUSTOMERS_ENABLED=true`, every Google sign-in also ensures a managed
customer on the backend, keyed by the Google subject. The customer id, wallet
address and funding history live on the user's ledger blob. The first paid
contact or jobs-fallback call moves the welcome amount into that wallet, once;
top-ups stay in the app's own ledger and never move money there. Contact search, email reveal
and the TheirStack top-up then settle from the user's own wallet with a fresh
`Idempotency-Key` per attempt. Resume parsing, drafting and the first contact
rung stay on the operator key because the backend cannot settle those per
customer. Any customer-side failure (feature off upstream, wallet still
provisioning, unfunded, paused, over budget, expired token) falls back to the
operator key for that call and is logged as `[customer] fell back`. A user is
never blocked by wallet plumbing.

```bash
pnpm install
pnpm dev
```

## Layout

```
app/page.tsx               landing + Google sign-in
app/app/                   after sign-in: choose job hunt or review
app/jobs/                  the five-step job flow with the status bar
app/review/                the review flow, the report, the heatmap
app/saved/                 saved reviews, jobs, contacts and drafts
app/admin/                 money per currency, approve manual UPI
app/credits.tsx            the email packs sheet (Razorpay / Stripe, or manual UPI)
app/checkout.ts            starts a payment: Stripe's page or Razorpay's modal
app/api/auth/google/*      sign in / callback / logout
app/api/extract            PDF / DOCX / TXT → text (free)
app/api/{parse,jobs,contact,email,draft}   one paid step each
app/api/review/*           start (draft), preview (free scan), run (charge + run), status, page image
app/api/checkout           a Razorpay order (rupees) or Stripe Checkout (dollars), for a pack or a review
app/api/razorpay/webhook   credits a captured Razorpay payment
app/api/razorpay/check     after the Razorpay window closes: did the order get paid anyway?
app/api/stripe/webhook     credits a completed Stripe payment
app/api/recharge           manual UPI: user reports a payment
app/api/admin/recharges    operator lists / approves
app/api/alerts             weekly job email on / off; unsubscribe/ is the link in the email
app/api/cron/alerts        the Monday run (Vercel cron, vercel.json)
lib/alerts.ts              alert storage, the email, the weekly run
lib/ledger.ts              balances in the account's currency (Vercel Blob)
lib/pay.ts                 which provider an account pays through
lib/razorpay.ts            orders, settling an order, webhook verification
lib/stripe.ts              Checkout + webhook verification, the return-page credit for both
lib/review.ts              the review pipeline and its prompts
lib/layout.ts              PDF text → visual lines; fallback scan
lib/profiles.ts            LinkedIn / X / GitHub / site reads
lib/provider.ts            the data backend client
lib/prices.ts              every price the user sees
```

MIT.
