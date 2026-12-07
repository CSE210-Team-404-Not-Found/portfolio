import type { ProfileLink } from './usePortfolioProfile.ts'

/** What the edit profile form lets you change, and what saving takes. */
export type ProfileFields = {
  fullName: string
  jobTitle: string
  headline: string
  tagline: string
  availability: string
  description: string
  location: string
  openTo: string
  email: string
  links: ProfileLink[]
  workSubtitle: string
}
