import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'
import { cx } from './cx.ts'

const INPUT_CLASS =
  'mt-1 w-full rounded-lg border border-neutral-300 bg-transparent px-3 py-2 dark:border-neutral-700'

/** A text box with the app's styling and no label of its own; give it an aria-label. */
export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cx(INPUT_CLASS, className)} {...rest} />
}

function FieldLabel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      {children}
    </label>
  )
}

/** A labelled text box. */
export function TextField({ label, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <FieldLabel label={label}>
      <Input {...rest} />
    </FieldLabel>
  )
}

/** A labelled multi-line text box. */
export function TextAreaField({
  label,
  className,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  return (
    <FieldLabel label={label}>
      <textarea className={cx(INPUT_CLASS, className)} {...rest} />
    </FieldLabel>
  )
}
