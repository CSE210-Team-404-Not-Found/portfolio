import { cx } from './cx.ts'

export type ButtonVariant = 'primary' | 'secondary' | 'danger'
export type ButtonSize = 'md' | 'sm'

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900',
  secondary: 'border border-neutral-300 hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800',
  danger: 'text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950',
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  md: 'px-4 py-2',
  sm: 'px-3 py-1.5',
}

/** The classes of a button in one of the app's styles, for links that should look like one. */
export function buttonClass(variant: ButtonVariant, size: ButtonSize = 'md', className?: string) {
  return cx('rounded-full text-sm disabled:opacity-50', SIZE_CLASSES[size], VARIANT_CLASSES[variant], className)
}
