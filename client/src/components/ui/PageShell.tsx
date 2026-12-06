import type { ReactNode } from 'react'

/** The <main> of every page, centred with side padding. Pass the page's width and vertical padding. */
export function PageShell({ className, children }: { className: string; children: ReactNode }) {
  return <main className={`mx-auto w-full flex-1 px-4 ${className}`}>{children}</main>
}
