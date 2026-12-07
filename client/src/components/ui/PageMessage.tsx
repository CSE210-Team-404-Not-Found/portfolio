import type { ReactNode } from 'react'

type PageMessageProps = {
  title: string
  className?: string
  children?: ReactNode
}

/** A page with nothing to show but a heading and a line of explanation: not found, not yours, and so on. */
export function PageMessage({ title, className, children }: PageMessageProps) {
  return (
    <div className={className}>
      <h1 className="text-3xl font-semibold">{title}</h1>
      {children && <p className="mt-2 text-neutral-600 dark:text-neutral-400">{children}</p>}
    </div>
  )
}
