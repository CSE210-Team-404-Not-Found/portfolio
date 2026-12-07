import type { ReactNode } from 'react'
import { cx } from './cx.ts'

type ErrorMessageProps = {
  id?: string
  className?: string
  children: ReactNode
}

/** A problem to tell the person about, announced to screen readers when it appears. */
export function ErrorMessage({ id, className, children }: ErrorMessageProps) {
  return (
    <p id={id} role="alert" className={cx('text-sm text-red-600 dark:text-red-400', className)}>
      {children}
    </p>
  )
}
