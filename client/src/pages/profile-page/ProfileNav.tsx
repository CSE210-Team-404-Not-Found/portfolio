// top bar of someone's portfolio from Loisel's figma (02 / Profile page)
// this is separate from the site navbar in Header.tsx
// recordUrl links to their saved profile record on PDSls, when there is one
export function ProfileNav({ name, recordUrl }: { name: string; recordUrl?: string }) {
  return (
    <nav
      aria-label="Portfolio sections"
      className="flex items-center justify-between gap-4 border-b border-neutral-200 pb-4 dark:border-neutral-800"
    >
      <span className="truncate text-lg font-medium">{name}</span>
      {recordUrl && (
        <a href={recordUrl} target="_blank" rel="noreferrer" className="shrink-0 text-sm text-taupe underline-offset-4 hover:underline">
          View on PDSls ↗
        </a>
      )}
    </nav>
  )
}
