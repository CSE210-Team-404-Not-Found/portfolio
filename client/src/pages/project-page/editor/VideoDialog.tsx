import { useState, type FormEvent } from 'react'
import type { Editor } from '@tiptap/core'
import { Button } from '../../../components/ui/Button.tsx'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { ErrorMessage } from '../../../components/ui/ErrorMessage.tsx'
import { TextField } from '../../../components/ui/TextField.tsx'
import { isYoutubeUrl } from '../../../projects/document-schema.ts'

export function VideoDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  // where the cursor was before the dialog took focus
  const [position] = useState(editor.state.selection.to)
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')

  function apply(event: FormEvent) {
    event.preventDefault()
    // the dialog sits inside the project form so don't submit that too
    event.stopPropagation()
    const src = url.trim()
    if (!isYoutubeUrl(src)) {
      setError('Use a valid YouTube video URL. Other video providers are not supported yet.')
      return
    }
    editor.chain().focus().insertContentAt(position, { type: 'youtube', attrs: { src } }).run()
    onClose()
  }

  return (
    <Dialog title="Add video" onClose={onClose}>
      <form onSubmit={apply} className="space-y-4">
        <TextField
          label="Video URL"
          data-dialog-autofocus
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="Paste a video link"
          aria-invalid={Boolean(error)}
          aria-describedby="editor-video-help"
        />
        <p id="editor-video-help" className="text-sm text-neutral-600 dark:text-neutral-400">
          Currently supports YouTube links.
        </p>
        {error && <ErrorMessage>{error}</ErrorMessage>}
        <footer className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={!url.trim()}>
            Insert video
          </Button>
        </footer>
      </form>
    </Dialog>
  )
}
