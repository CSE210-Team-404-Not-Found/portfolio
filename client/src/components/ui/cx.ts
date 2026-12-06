/** Joins class names, leaving out anything falsy, e.g. `cx('p-2', active && 'bg-neutral-100')`. */
export function cx(...parts: (string | false | undefined)[]) {
  return parts.filter(Boolean).join(' ')
}
