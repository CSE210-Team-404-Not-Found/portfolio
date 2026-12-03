// top bar of someone's portfolio from Loisel's figma (02 / Profile page)
// this is separate from the site navbar in Header.tsx
export function ProfileNav({ name, email }: { name: string; email?: string }) {
  return (
    <nav
      aria-label="Portfolio sections"
      className="flex items-center justify-between gap-4 border-b border-neutral-200 pb-4 dark:border-neutral-800"
    >
      <span className="truncate text-lg font-medium">{name}</span>

      {/* these jump down to the sections with id="work" and id="about" */}
      <ul className="flex shrink-0 gap-5 text-sm text-neutral-600 dark:text-neutral-400">
        <li>
          <a href="#work" className="hover:text-neutral-900 dark:hover:text-neutral-100">
            Work
          </a>
        </li>
        <li>
          <a href="#about" className="hover:text-neutral-900 dark:hover:text-neutral-100">
            About
          </a>
        </li>
        {/* only there if they've added an email */}
        {email && (
          <li>
            <a
              href={`mailto:${email}`}
              className="text-neutral-900 hover:underline hover:underline-offset-4 dark:text-neutral-100"
            >
              Let's talk ↗
            </a>
          </li>
        )}
      </ul>
    </nav>
  )
}
