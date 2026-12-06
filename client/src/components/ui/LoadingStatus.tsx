import type { ReactNode } from 'react'
import { cx } from './cx.ts'

/** A "loading…" line, announced to screen readers as a status. */
export function LoadingStatus({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <p role="status" className={cx('text-neutral-600 dark:text-neutral-400', className)}>
      {children}
    </p>
  )
}
