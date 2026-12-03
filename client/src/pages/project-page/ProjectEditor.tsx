import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import { Bold, Heading2, Heading3, ImageUp, Italic, Link as LinkIcon, List, ListOrdered } from 'lucide-react'
import { DOCUMENT_CLASS, isYoutubeUrl, projectExtensions } from './editor/extensions.ts'
import { LinkDialog } from './editor/LinkDialog.tsx'
import { EditorError, insertMediaFile, MAX_IMAGE_SIZE } from './editor/media.ts'
import { MediaControls } from './editor/MediaControls.tsx'
import { COVER_CLASS, ProjectLayout, SUMMARY_CLASS, TITLE_CLASS } from './ProjectLayout.tsx'
import type { ProjectContent, ProjectDraft } from './useProject.ts'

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

const THUMBNAIL_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])

// the padding and negative margin cancel out so the text sits where it does on the page
const EDITABLE_CLASS =
  '-m-2 rounded-lg p-2 outline-1 outline-neutral-300 outline-dashed hover:outline-neutral-400 focus:outline-solid focus:outline-neutral-500 dark:outline-neutral-700 dark:hover:outline-neutral-600'
const secondaryButtonClass =
  'rounded-lg border border-neutral-300 px-4 py-2 text-sm hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-700 dark:hover:bg-neutral-800'

// the project page with its title, summary, thumbnail and description editable in place
// limits follow Max's project lexicon
export function ProjectEditor({ initial, saving, error, onSave, onCancel, onDelete }: ProjectEditorProps) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [summary, setSummary] = useState(initial?.summary ?? '')
  const [thumbnailFile, setThumbnailFile] = useState<File>()
  const [thumbnailPreview, setThumbnailPreview] = useState<string>()
  const [mediaBusy, setMediaBusy] = useState(false)
  const [mediaError, setMediaError] = useState<string>()
  const [linkDialogOpen, setLinkDialogOpen] = useState(false)

  const editor = useEditor({
    extensions: projectExtensions(),
    content: initial?.document ?? '',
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
      handleDrop: (view, event, _slice, moved) => {
        const file = event.dataTransfer?.files[0]
        if (moved || !file) return false
        event.preventDefault()
        if (!view.editable) return true
        const position = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos
        setMediaBusy(true)
        setMediaError(undefined)
        insertMediaFile(editor, file, position)
          .catch((cause) =>
            setMediaError(cause instanceof EditorError ? cause.message : 'Could not add this file.'),
          )
          .finally(() => setMediaBusy(false))
        return true
      },
      attributes: {
        role: 'textbox',
        'aria-label': 'Description',
        'aria-multiline': 'true',
        class: `min-h-48 ${EDITABLE_CLASS} ${DOCUMENT_CLASS}`,
      },
    },
  })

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

  // the description can't change while it's being saved
  useEffect(() => {
    editor.setEditable(!saving)
  }, [editor, saving])

  // frees the picked thumbnail's preview once it's replaced or the editor closes
  useEffect(() => {
    return () => {
      if (thumbnailPreview) URL.revokeObjectURL(thumbnailPreview)
    }
  }, [thumbnailPreview])

  function chooseThumbnail(file?: File) {
    if (!file) return
    if (!THUMBNAIL_TYPES.has(file.type)) {
      setMediaError('Choose a JPEG, PNG, WebP, or GIF thumbnail.')
      return
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setMediaError('Thumbnails must be 1 MB or smaller.')
      return
    }
    setMediaError(undefined)
    setThumbnailFile(file)
    setThumbnailPreview(URL.createObjectURL(file))
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (mediaBusy) return
    setMediaError(undefined)
    onSave({ title, summary, document: editor.getJSON(), thumbnailFile })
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

  const cover = thumbnailPreview ?? initial?.thumbnailUrl
  const shownError = mediaError ?? error

  // clicking the thumbnail (or the space for one) picks a new one
  const thumbnail = (
    <label className="group relative block cursor-pointer rounded-xl focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-neutral-500">
      {cover ? (
        <>
          <img src={cover} alt="Project thumbnail" className={COVER_CLASS} />
          <span className="absolute right-3 bottom-3 inline-flex items-center gap-2 rounded-lg bg-black/60 px-3 py-2 text-sm text-white group-hover:bg-black/75">
            <ImageUp size={18} aria-hidden="true" />
            Change thumbnail
          </span>
        </>
      ) : (
        <span className="flex h-28 items-center justify-center gap-2 rounded-xl border-2 border-dashed border-neutral-300 text-sm text-neutral-600 group-hover:border-neutral-400 dark:border-neutral-700 dark:text-neutral-400">
          <ImageUp size={18} aria-hidden="true" />
          Add a thumbnail (optional, up to 1 MB)
        </span>
      )}
      <input
        type="file"
        aria-label="Thumbnail"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(event) => chooseThumbnail(event.target.files?.[0])}
        className="sr-only"
      />
    </label>
  )

  return (
    <>
      <form onSubmit={handleSubmit} aria-label="Edit project">
        <fieldset disabled={saving} className="min-w-0">
          <ProjectLayout
            cover={thumbnail}
            title={
              <input
                aria-label="Title"
                placeholder="Project title"
                required
                maxLength={100}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className={`${TITLE_CLASS} ${EDITABLE_CLASS} block w-full bg-transparent`}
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
                {toolbarButton('Add link', formatting.link, <LinkIcon size={20} aria-hidden="true" />, () =>
                  setLinkDialogOpen(true),
                )}
              </div>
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

          {/* save bar, stays at the bottom of the screen while editing */}
          <div className="sticky bottom-0 z-10 -mx-4 mt-10 border-t border-neutral-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/95">
            {shownError && (
              <p role="alert" className="mb-2 text-sm text-red-600 dark:text-red-400">
                {shownError}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={saving || mediaBusy}
                className="rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900"
              >
                {saving ? 'Saving…' : initial ? 'Save changes' : 'Create project'}
              </button>
              <button type="button" onClick={onCancel} className={secondaryButtonClass}>
                Cancel
              </button>
              <p className="text-xs text-neutral-500">
                Saves to your public AT Protocol account. Images 1 MB each (up to 5), audio and 3D
                files 10 MB each.
              </p>
              {onDelete && (
                <button
                  type="button"
                  disabled={saving || mediaBusy}
                  onClick={() => {
                    if (window.confirm('Delete this project? This can’t be undone.')) onDelete()
                  }}
                  className="ml-auto rounded-lg px-4 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50 dark:text-red-400 dark:hover:bg-red-950"
                >
                  Delete project
                </button>
              )}
            </div>
          </div>
        </fieldset>
      </form>

      {linkDialogOpen && <LinkDialog editor={editor} onClose={() => setLinkDialogOpen(false)} />}
    </>
  )
}
