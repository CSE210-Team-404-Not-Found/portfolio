import type { ReactNode } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import type { JSONContent } from '@tiptap/core'
import { DOCUMENT_CLASS, projectExtensions } from '../../projects/document-schema.ts'

// the project page and the editor share these so editing looks like the page itself
export const COVER_CLASS = 'aspect-video w-full rounded-xl object-cover'
export const TITLE_CLASS = 'text-3xl font-semibold'
export const SUMMARY_CLASS = 'text-lg text-neutral-600 dark:text-neutral-400'

type ProjectLayoutProps = {
  cover?: ReactNode
  title: ReactNode
  summary: ReactNode
  // next to the title, like the edit button
  action?: ReactNode
  // the description
  children: ReactNode
}

export function ProjectLayout({ cover, title, summary, action, children }: ProjectLayoutProps) {
  return (
    <article className="mt-6">
      {cover && <div className="mb-8">{cover}</div>}
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          {title}
          <div className="mt-2">{summary}</div>
        </div>
        {action}
      </header>
      <div className="mt-10">{children}</div>
    </article>
  )
}

/** The saved description, read only. */
export function ProjectDescription({ content }: { content: JSONContent }) {
  const editor = useEditor(
    {
      extensions: projectExtensions(),
      content,
      editable: false,
      editorProps: { attributes: { class: DOCUMENT_CLASS } },
    },
    // shows the new description after it's saved
    [content],
  )
  return <EditorContent editor={editor} />
}
