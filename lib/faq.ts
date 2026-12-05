// The questions an Indian job seeker asks before paying a job tool: what is
// free, how credits work, where emails come from, spam, data, Gmail, job
// guarantees, freshers, coverage, and the review (market research
// 2026-12-05). Every number comes from lib/prices.ts.
import { DAILY, PACKS, REVIEW_PRICE, type Currency, money } from './prices'

export type QA = readonly [string, string]

export function faq(c: Currency): QA[] {
  const m = (n: number) => money(n, c)
  const cheapestEach = Math.min(...PACKS.map((p) => p.price[c] / p.emails))
  return [
    [
      'What is free, and what do I pay for?',
      `Reading your resume, job search, finding the HR and hiring managers, cold emails and referral requests, your resume score and job alerts are free, within a daily limit (${DAILY.free.jobs} searches a day, more once you have bought a pack). You pay for HR email IDs, for deep searches, and for the full resume and LinkedIn review (${m(REVIEW_PRICE[c])}).`,
    ],
    [
      'How do email credits work? Do they expire?',
      `One credit reveals one work email ID. If we can't find the email, the credit stays with you. Credits come in packs you buy once, from ${m(PACKS[0].price[c])} for ${PACKS[0].emails} (about ${m(Math.round(cheapestEach / 100) * 100)} an email in the largest pack), and they never expire. There is no subscription.`,
    ],
    [
      'Where do the email IDs come from?',
      'From professional contact databases, matched to the person’s LinkedIn profile and their company’s domain. We show only work emails, never personal ones. No source is perfect, so an occasional email can bounce.',
    ],
    [
      'Will HR see my email as spam?',
      'You send it yourself, from your own email, to one person, about one role, in words written from your resume. That reads like a real note, not a mass mailing. We never send anything on your behalf.',
    ],
    [
      'Can Job Hunter read my Gmail?',
      'No. Google sign-in only shares your name and email address with us. We can’t read, send or delete anything in your mailbox.',
    ],
    [
      'Is my resume safe?',
      'Your saved jobs, contacts, drafts and reviews are stored privately with your account and shown only to you. We use your resume only to find your jobs, score it and write your notes.',
    ],
    [
      'Do you guarantee an interview or a job?',
      'No. Job Hunter is a tool, not a placement agency or recruiter. It finds openings, the people hiring and their email IDs, and writes your note. Whether they reply depends on your profile and your message.',
    ],
    [
      'Does it work for freshers?',
      'Yes. Search any title, including fresher and internship roles. Your resume score also shows what a recruiter notices first when you have little experience to show.',
    ],
    [
      'Which jobs and cities does it cover?',
      `Recent openings from major job boards, for any title, in Indian cities or abroad, on-site or remote. When a search comes back thin, a deep search looks through a second, larger job database; each pack includes some (${PACKS.map((p) => p.deep).join(', ')} in the three packs).`,
    ],
    [
      `What is in the ${m(REVIEW_PRICE[c])} review?`,
      'The free resume score shows your score and where a recruiter’s eye lands in the first six seconds. The full review adds your LinkedIn, GitHub, X and website, your fit and gaps for up to three roles, the keywords you’re missing for each, and a rewritten headline, summary and bullets. If a review doesn’t complete, it is refunded automatically.',
    ],
  ]
}
