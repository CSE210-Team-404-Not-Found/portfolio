import { useState, type FormEvent } from 'react'
import { getMarkRange, type Editor } from '@tiptap/core'
import { Button } from '../../../components/ui/Button.tsx'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { ErrorMessage } from '../../../components/ui/ErrorMessage.tsx'
import { TextField } from '../../../components/ui/TextField.tsx'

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
    <Dialog title={hasLink ? 'Edit link' : 'Add link'} onClose={onClose}>
      <form onSubmit={apply} className="space-y-4">
        <TextField
          label="Text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Text to display"
        />
        <TextField
          label="Link URL"
          data-dialog-autofocus
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://example.com"
          aria-invalid={Boolean(error)}
        />
        {error && <ErrorMessage>{error}</ErrorMessage>}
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
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={!url.trim()}>
            Apply link
          </Button>
        </footer>
      </form>
    </Dialog>
  )
}
