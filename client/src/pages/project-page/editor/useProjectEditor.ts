import { useEffect } from 'react'
import type { JSONContent } from '@tiptap/core'
import { useEditor } from '@tiptap/react'
import { DOCUMENT_CLASS, isYoutubeUrl, projectExtensions } from '../../../projects/document-schema.ts'
import { messageOf } from '../../../projects/media.ts'
import { insertMediaFile } from './insert-media.ts'
import { importJson } from './json-file.ts'

// the padding and negative margin cancel out so the text sits where it does on the page
export const EDITABLE_CLASS =
  '-m-2 rounded-lg p-2 outline-1 outline-neutral-300 outline-dashed hover:outline-neutral-400 focus:outline-solid focus:outline-neutral-500 dark:outline-neutral-700 dark:hover:outline-neutral-600'

type ProjectEditorOptions = {
  // leave out to start from an empty description
  content?: JSONContent
  saving: boolean
  // a dropped file makes the editor busy until it's added, or couldn't be
  onMediaBusyChange: (busy: boolean) => void
  onMediaError: (message: string | undefined) => void
  onUpdate?: (document: JSONContent) => void
  onFocus?: () => void
  label?: string
}

/** The description editor. A pasted YouTube link becomes a video, and a dropped file is added where it landed. */
export function useProjectEditor({ content, saving, onMediaBusyChange, onMediaError, onUpdate, onFocus, label = 'Description' }: ProjectEditorOptions) {
  const editor = useEditor({
    extensions: projectExtensions(),
    content: content ?? '',
    onUpdate: ({ editor }) => onUpdate?.(editor.getJSON()),
    onFocus,
    editorProps: {
      // a youtube link on its own becomes a video
      handlePaste: (view, event) => {
        if (!view.editable) return false
        const src = event.clipboardData?.getData('text/plain').trim()
        if (!src || !isYoutubeUrl(src)) return false
        view.dispatch(view.state.tr.replaceSelectionWith(view.state.schema.nodes.youtube.create({ src })))
        return true
      },
      // dropped files go where they were dropped
      handleDOMEvents: {
        dragover: (_view, event) => {
          if (!event.dataTransfer?.types.includes('Files')) return false
          event.preventDefault()
          return true
        },
      },
      handleDrop: (view, event, _slice, moved) => {
        const file = event.dataTransfer?.files[0]
        if (moved || !file) return false
        event.preventDefault()
        if (!view.editable) return true
        const position = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos
        onMediaBusyChange(true)
        onMediaError(undefined)
        void (file.name.toLowerCase().endsWith('.json') ? importJson(editor, file, position) : insertMediaFile(editor, file, position))
          .catch((cause) => onMediaError(messageOf(cause, 'Could not add this file.')))
          .finally(() => onMediaBusyChange(false))
        return true
      },
      attributes: {
        role: 'textbox',
        'aria-label': label,
        'aria-multiline': 'true',
        class: `min-h-48 ${EDITABLE_CLASS} ${DOCUMENT_CLASS}`,
      },
    },
  })

  // the description can't change while it's being saved
  useEffect(() => {
    editor.setEditable(!saving)
  }, [editor, saving])

  return editor
}
