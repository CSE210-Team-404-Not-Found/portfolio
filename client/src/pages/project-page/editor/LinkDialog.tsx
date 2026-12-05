import { useState, type FormEvent } from 'react'
import { getMarkRange, type Editor } from '@tiptap/core'
import { EditorDialog } from './EditorDialog.tsx'

const inputClass =
  'mt-1 w-full rounded-lg border border-neutral-300 bg-transparent px-3 py-2 dark:border-neutral-700'
const secondaryButtonClass =
  'rounded-lg border border-neutral-300 px-4 py-2 text-sm hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800'

export function LinkDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  // with the cursor inside a link the whole link gets edited, otherwise just the selection
  const [range] = useState(
    () =>
      getMarkRange(editor.state.selection.$from, editor.schema.marks.link) ?? {
        from: editor.state.selection.from,
        to: editor.state.selection.to,
      },
  )
  const [originalText] = useState(() => editor.state.doc.textBetween(range.from, range.to, ' '))
  const [text, setText] = useState(originalText)
  const [url, setUrl] = useState(String(editor.getAttributes('link').href ?? ''))
  const [error, setError] = useState('')
  const hasLink = editor.isActive('link')

  function apply(event: FormEvent) {
    event.preventDefault()
    // the dialog sits inside the project form so don't submit that too
    event.stopPropagation()
    const href = url.trim()
    try {
      const parsed = new URL(href)
      if (!['http:', 'https:', 'mailto:'].includes(parsed.protocol)) throw new Error('Invalid link')
    } catch {
      setError('Use an http://, https://, or mailto: link.')
      return
    }
    const chain = editor.chain().focus().setTextSelection(range)
    // keeps any bold or italic on the text when only the url changed
    if (range.from !== range.to && text === originalText) chain.setLink({ href }).run()
    else
      chain
        .insertContent({ type: 'text', text: text.trim() || href, marks: [{ type: 'link', attrs: { href } }] })
        .unsetMark('link')
        .run()
    onClose()
  }

  return (
    <EditorDialog title={hasLink ? 'Edit link' : 'Add link'} onClose={onClose}>
      <form onSubmit={apply} className="space-y-4">
        <label className="block">
          <span className="text-sm font-medium">Text</span>
          <input
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Text to display"
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Link URL</span>
          <input
            data-dialog-autofocus
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://example.com"
            aria-invalid={Boolean(error)}
            className={inputClass}
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
        <footer className="flex justify-end gap-2">
          {hasLink && (
            <button
              type="button"
              onClick={() => {
                editor.chain().focus().setTextSelection(range).unsetLink().run()
                onClose()
              }}
              className="mr-auto px-2 text-sm text-red-600 hover:underline dark:text-red-400"
            >
              Remove link
            </button>
          )}
          <button type="button" onClick={onClose} className={secondaryButtonClass}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={!url.trim()}
            className="rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900"
          >
            Apply link
          </button>
        </footer>
      </form>
    </EditorDialog>
  )
}
