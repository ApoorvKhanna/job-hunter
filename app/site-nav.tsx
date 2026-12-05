import { NAMES } from '@/lib/names'
import { StartButton } from './start-button'

/** The signed-out top bar: the things Job Hunter does, Pricing, and sign-in. */
export default function SiteNav({ ready, signedIn }: { ready: boolean; signedIn?: boolean }) {
  return (
    <nav className="site-nav">
      <a className="brand" href="/">
        Job Hunter
      </a>
      <div className="site-links">
        <a href="/#job-search">{NAMES.jobSearch}</a>
        <a href="/#hr-email">{NAMES.emailId}</a>
        <a href="/#resume-score">{NAMES.score}</a>
        <a href="/#job-alerts">{NAMES.alerts}</a>
        <a href="/pricing">Pricing</a>
      </div>
      {signedIn ? (
        <a className="btn sm" href="/app">
          Open Job Hunter
        </a>
      ) : (
        <div className="site-nav-cta">
          <a className="site-signin" href="/api/auth/google/start" aria-disabled={!ready}>
            Sign in
          </a>
          <StartButton href="/api/auth/google/start" size="bar" from="nav">
            Get started
          </StartButton>
        </div>
      )}
    </nav>
  )
}

/** Google sign-in: the only way in. */
export function GoogleButton({ ready, label, big, small }: { ready: boolean; label: string; big?: boolean; small?: boolean }) {
  return (
    <a className={`btn google${big ? ' big' : ''}${small ? ' sm' : ''}`} href="/api/auth/google/start" aria-disabled={!ready}>
      <GoogleMark /> {label}
    </a>
  )
}

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}
