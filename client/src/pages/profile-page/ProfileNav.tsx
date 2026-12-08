// top bar of someone's portfolio from Loisel's figma (02 / Profile page)
// this is separate from the site navbar in Header.tsx
export function ProfileNav({ name }: { name: string }) {
  return (
    <nav
      aria-label="Portfolio sections"
      className="flex items-center justify-between gap-4 border-b border-neutral-200 pb-4 dark:border-neutral-800"
    >
      <span className="truncate text-lg font-medium">{name}</span>
    </nav>
  )
}
