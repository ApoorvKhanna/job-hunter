// What Job Hunter calls each thing, the way people search for it in India
// (Google Ads, India, 2026-12-05): "job alerts" 673K a month, "ats score
// checker" 135K, "resume checker" 18K, "resume score" 15K, "job search" 15K,
// "email finder" 18K, "hr email id" 2.9K (12K in Oct), "job referral" 1.3K,
// "cold email for job" 390. In India the person is "HR", not "recruiter".
// Every label on the home page, pricing, Home and the tabs reads from here.

export const NAMES = {
  jobSearch: 'Job search',
  matches: 'Job matches',
  hr: 'HR and hiring managers',
  emailId: 'HR email ID',
  outreach: 'Cold email or referral request',
  score: 'Resume score',
  review: 'Resume and LinkedIn review',
  alerts: 'Job alerts',
  credits: 'Email credits',
  deep: 'Deep search',
} as const

/** The job search's five steps, in order (app/jobs/flow.tsx). */
export const JOB_STEPS = ['Resume', 'Profile', NAMES.matches, 'HR contacts', 'Email ID and note'] as const
