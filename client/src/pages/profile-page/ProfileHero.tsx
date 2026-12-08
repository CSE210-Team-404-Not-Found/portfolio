import type { ReactNode } from 'react'
import type { ProfileLink } from '../../profile/usePortfolioProfile.ts'

type ProfileHeroProps = {
  name: string
  jobTitle?: string
  headline?: string
  tagline?: string
  availability?: string
  intro?: string
  location?: string
  openTo?: string
  links?: ProfileLink[]
  email?: string
  // share and edit, in a row under both sides
  actions?: ReactNode
}

// big section at the top of the figma profile page
// left side is job title + headline and right side is the intro + links, with the buttons under both
// everything but the name is optional and just doesn't show if it's empty
export function ProfileHero({
  name,
  jobTitle,
  headline,
  tagline,
  availability,
  intro,
  location,
  openTo,
  links = [],
  email,
  actions,
}: ProfileHeroProps) {
  // email goes at the end of the links like in figma
  const allLinks = email ? [...links, { label: 'Email', url: `mailto:${email}` }] : links

  return (
    <section id="about" aria-label="About" className="grid gap-x-8 pt-8 pb-4 md:grid-cols-12 md:pt-10">
      <div className="md:col-span-7">
        {jobTitle && (
          <p className="text-xs font-medium tracking-wider text-neutral-500 uppercase dark:text-neutral-400">
            {jobTitle}
          </p>
        )}
        {/* their name is already in the top bar so this is their headline if they wrote one */}
        <h1 className="mt-3 text-4xl break-words sm:text-5xl md:text-6xl">{headline || name}</h1>
        {tagline && <p className="mt-3 text-neutral-500 dark:text-neutral-400">{tagline}</p>}
        {availability && (
          <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-neutral-200 px-3 py-1 text-xs dark:bg-neutral-800">
            <span aria-hidden="true">•</span>
            {availability}
          </p>
        )}
      </div>

      <div className="mt-8 md:col-span-5 md:mt-0 md:pt-8">
        {intro && <p className="whitespace-pre-line break-words">{intro}</p>}

        {(location || openTo) && (
          <p className="mt-5 text-sm text-neutral-600 dark:text-neutral-400">
            {location && `Based in ${location}. `}
            {openTo && `Open to ${openTo}.`}
          </p>
        )}

        {allLinks.length > 0 && (
          <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {allLinks.map((link) => (
              <li key={link.url}>
                <a
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="underline-offset-4 hover:underline"
                >
                  {link.label} ↗
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>

      {actions && <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-3 md:col-span-12">{actions}</div>}
    </section>
  )
}
