import { useState, type FormEvent } from 'react'
import type { Editor } from '@tiptap/core'
import { EditorDialog } from './EditorDialog.tsx'
import { isYoutubeUrl } from './extensions.ts'

const secondaryButtonClass =
  'rounded-lg border border-neutral-300 px-4 py-2 text-sm hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800'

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
    <EditorDialog title="Add video" onClose={onClose}>
      <form onSubmit={apply} className="space-y-4">
        <label className="block">
          <span className="text-sm font-medium">Video URL</span>
          <input
            data-dialog-autofocus
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="Paste a video link"
            aria-invalid={Boolean(error)}
            aria-describedby="editor-video-help"
            className="mt-1 w-full rounded-lg border border-neutral-300 bg-transparent px-3 py-2 dark:border-neutral-700"
          />
        </label>
        <p id="editor-video-help" className="text-sm text-neutral-600 dark:text-neutral-400">
          Currently supports YouTube links.
        </p>
        {error && (
          <p role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
        <footer className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={secondaryButtonClass}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={!url.trim()}
            className="rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900"
          >
            Insert video
          </button>
        </footer>
      </form>
    </EditorDialog>
  )
}
