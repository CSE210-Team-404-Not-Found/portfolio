import { useState, type FormEvent } from 'react'
import { EditorContent } from '@tiptap/react'
import { FormattingControls } from './editor/FormattingControls.tsx'
import { LinkDialog } from './editor/LinkDialog.tsx'
import { MediaControls } from './editor/MediaControls.tsx'
import { SaveBar } from './editor/SaveBar.tsx'
import { ThumbnailPicker } from './editor/ThumbnailPicker.tsx'
import { EDITABLE_CLASS, useProjectEditor } from './editor/useProjectEditor.ts'
import { ProjectLayout, SUMMARY_CLASS, TITLE_CLASS } from './ProjectLayout.tsx'
import type { ProjectContent, ProjectDraft } from '../../projects/useProject.ts'

type ProjectEditorProps = {
  // leave out to start a new project
  initial?: ProjectContent
  saving: boolean
  // why saving or deleting failed
  error?: string
  onSave: (draft: ProjectDraft) => void
  onCancel: () => void
  // only for projects that already exist
  onDelete?: () => void
}

// the project page with its title, summary, thumbnail and description editable in place
// limits follow Max's project lexicon
export function ProjectEditor({ initial, saving, error, onSave, onCancel, onDelete }: ProjectEditorProps) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [summary, setSummary] = useState(initial?.summary ?? '')
  const [thumbnailFile, setThumbnailFile] = useState<File>()
  const [mediaBusy, setMediaBusy] = useState(false)
  const [mediaError, setMediaError] = useState<string>()
  const [linkDialogOpen, setLinkDialogOpen] = useState(false)
  const editor = useProjectEditor({
    content: initial?.document,
    saving,
    onMediaBusyChange: setMediaBusy,
    onMediaError: setMediaError,
  })

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (mediaBusy) return
    setMediaError(undefined)
    onSave({ title, summary, document: editor.getJSON(), thumbnailFile })
  }

  return (
    <>
      <form onSubmit={handleSubmit} aria-label="Edit project">
        <fieldset disabled={saving} className="min-w-0">
          <ProjectLayout
            cover={<ThumbnailPicker current={initial?.thumbnailUrl} onPick={setThumbnailFile} onError={setMediaError} />}
            title={
              // a textarea so a long title wraps on narrow screens, but kept to one line
              <textarea
                aria-label="Title"
                placeholder="Project title"
                required
                maxLength={100}
                rows={1}
                value={title}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.preventDefault()
                }}
                onChange={(event) => setTitle(event.target.value.replace(/\n/g, ' '))}
                className={`${TITLE_CLASS} ${EDITABLE_CLASS} field-sizing-content block w-full resize-none bg-transparent`}
              />
            }
            summary={
              <textarea
                aria-label="Summary"
                placeholder="A one or two line summary"
                required
                maxLength={200}
                rows={1}
                value={summary}
                onChange={(event) => setSummary(event.target.value)}
                className={`${SUMMARY_CLASS} ${EDITABLE_CLASS} mt-4 field-sizing-content block w-full resize-none bg-transparent`}
              />
            }
          >
            {/* stays in view while writing a long description */}
            <div className="sticky top-0 z-10 -mx-2 mb-6 flex flex-wrap items-center gap-1 rounded-lg border border-neutral-200 bg-white/95 p-1 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/95">
              <FormattingControls editor={editor} onAddLink={() => setLinkDialogOpen(true)} />
              <span aria-hidden="true" className="mx-1 h-6 w-px bg-neutral-300 dark:bg-neutral-700" />
              <MediaControls
                editor={editor}
                disabled={saving}
                busy={mediaBusy}
                onBusyChange={setMediaBusy}
                onError={setMediaError}
              />
            </div>
            <EditorContent editor={editor} />
          </ProjectLayout>

          <SaveBar
            existing={initial !== undefined}
            saving={saving}
            busy={mediaBusy}
            error={mediaError ?? error}
            onCancel={onCancel}
            onDelete={onDelete}
          />
        </fieldset>
      </form>

      {linkDialogOpen && <LinkDialog editor={editor} onClose={() => setLinkDialogOpen(false)} />}
    </>
  )
}
