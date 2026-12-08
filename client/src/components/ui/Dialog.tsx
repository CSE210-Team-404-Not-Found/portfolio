import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

// a modal with a title and a close button; escape and clicking outside close it too
export function Dialog({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)

  // the dialog has to be opened through the dom to get the backdrop and focus trapping
  useEffect(() => {
    const dialog = ref.current!
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.setAttribute('open', '')
    dialog.querySelector<HTMLInputElement>('[data-dialog-autofocus]')?.focus()
    return () => {
      if (typeof dialog.close === 'function') dialog.close()
    }
  }, [])

  return createPortal(
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      className={`m-auto w-full overflow-hidden rounded-xl bg-white p-0 text-neutral-900 shadow-xl backdrop:bg-black/40 dark:bg-neutral-900 dark:text-neutral-100 ${wide ? 'max-w-[min(94vw,80rem)]' : 'max-w-xl'}`}
    >
      {/* scrolls inside the dialog so its rounded corners clip the scrollbar */}
      <div className="mr-1.5 max-h-[calc(100dvh-3rem)] overflow-y-auto p-5 [scrollbar-width:thin]">
        <header className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-medium">{title}</h2>
          <button
            type="button"
            aria-label="Close dialog"
            title="Close"
            onClick={onClose}
            className="rounded-md p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        {children}
      </div>
    </dialog>,
    document.body,
  )
}
