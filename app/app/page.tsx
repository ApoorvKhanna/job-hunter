import { redirect } from 'next/navigation'
import { ensureAccount, walletOf } from '@/lib/ledger'
import { listSaved } from '@/lib/saved'
import { readSession } from '@/lib/session'
import { payConfig, settleReturn } from '@/lib/razorpay'
import { describeSearch, getAlert } from '@/lib/alerts'
import Home from './home'

export const dynamic = 'force-dynamic'

// The first screen after sign-in: what you can do, with where you left off.
export default async function AppPage({ searchParams }: { searchParams: Promise<{ topup?: string; credits?: string }> }) {
  const session = await readSession()
  if (!session) redirect('/')
  await ensureAccount(session)
  const sp = await searchParams
  const notice = await settleReturn(session.sub, sp.topup)
  const [account, items, alert] = await Promise.all([ensureAccount(session), listSaved(session.sub), getAlert(session.sub).catch(() => null)])
  const reviews = items.filter((i) => i.kind === 'review')
  const last = reviews[0]?.kind === 'review' ? reviews[0] : null
  return (
    <Home
      email={session.email}
      firstName={session.name.split(' ')[0] ?? ''}
      wallet={walletOf(account)}
      currency={account.currency}
      pay={payConfig()}
      notice={notice}
      counts={{
        jobs: items.filter((i) => i.kind === 'job').length,
        drafts: items.filter((i) => i.kind === 'note').length,
        contacts: items.filter((i) => i.kind === 'email').length,
        reviews: reviews.length,
      }}
      lastReview={last ? { id: last.id, at: last.at, roles: last.roles, overall: last.overall } : null}
      alert={alert?.on ? describeSearch(alert) : null}
      openCredits={sp.credits === '1'}
    />
  )
}
