import type { ReactNode } from 'react'
import type { Editor } from '@tiptap/core'
import { useEditorState } from '@tiptap/react'
import { Bold, Heading2, Heading3, Italic, Link as LinkIcon, List, ListOrdered } from 'lucide-react'

type FormattingControlsProps = {
  editor: Editor
  onAddLink: () => void
}

function toolbarButton(label: string, active: boolean, icon: ReactNode, run: () => void) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      // keeps the selection in the editor
      onMouseDown={(event) => event.preventDefault()}
      onClick={run}
      className="rounded-md p-2 hover:bg-neutral-100 aria-pressed:bg-neutral-200 dark:hover:bg-neutral-800 dark:aria-pressed:bg-neutral-700"
    >
      {icon}
    </button>
  )
}

/** The text formatting buttons. Each is pressed while the selection has that formatting. */
export function FormattingControls({ editor, onAddLink }: FormattingControlsProps) {
  const formatting = useEditorState({
    editor,
    selector: ({ editor }) => ({
      heading: editor.isActive('heading', { level: 2 }),
      subheading: editor.isActive('heading', { level: 3 }),
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      bulletList: editor.isActive('bulletList'),
      orderedList: editor.isActive('orderedList'),
      link: editor.isActive('link'),
    }),
  })

  return (
    <div role="group" aria-label="Text formatting" className="flex flex-wrap gap-1">
      {toolbarButton('Heading', formatting.heading, <Heading2 size={20} aria-hidden="true" />, () =>
        editor.chain().focus().toggleHeading({ level: 2 }).run(),
      )}
      {toolbarButton('Subheading', formatting.subheading, <Heading3 size={20} aria-hidden="true" />, () =>
        editor.chain().focus().toggleHeading({ level: 3 }).run(),
      )}
      {toolbarButton('Bold', formatting.bold, <Bold size={20} aria-hidden="true" />, () =>
        editor.chain().focus().toggleBold().run(),
      )}
      {toolbarButton('Italic', formatting.italic, <Italic size={20} aria-hidden="true" />, () =>
        editor.chain().focus().toggleItalic().run(),
      )}
      {toolbarButton('Bullet list', formatting.bulletList, <List size={20} aria-hidden="true" />, () =>
        editor.chain().focus().toggleBulletList().run(),
      )}
      {toolbarButton('Numbered list', formatting.orderedList, <ListOrdered size={20} aria-hidden="true" />, () =>
        editor.chain().focus().toggleOrderedList().run(),
      )}
      {toolbarButton('Add link', formatting.link, <LinkIcon size={20} aria-hidden="true" />, onAddLink)}
    </div>
  )
}
