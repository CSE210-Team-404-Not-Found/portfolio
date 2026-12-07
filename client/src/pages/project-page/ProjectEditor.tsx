import { useEffect, useState, type FormEvent } from 'react'
import { Eye, ImageUp, Pencil, Plus } from 'lucide-react'
import { EditorError, MAX_IMAGE_SIZE, validateMedia } from './editor/media.ts'
import { SectionEditor } from './editor/SectionEditor.tsx'
import { hasVisibleContent, joinProjectSections, splitProjectSections, splitHeroModel, type ProjectSection } from './editor/sections.ts'
import { COVER_CLASS, ProjectDescription, ProjectLayout, ProjectModelVisual, SUMMARY_CLASS, TITLE_CLASS } from './ProjectLayout.tsx'
import type { ProjectContent, ProjectDraft } from './useProject.ts'

type ProjectEditorProps = {
  initial?: ProjectContent
  saving: boolean
  error?: string
  onSave: (draft: ProjectDraft) => void
  onCancel: () => void
  onDelete?: () => void
}
const THUMBNAIL_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
const EDITABLE_CLASS = '-m-2 rounded-lg p-2 outline-1 outline-warm-gray outline-dashed hover:outline-beige focus:outline-solid focus:outline-taupe'
const secondaryButtonClass = 'rounded-full border border-warm-gray px-4 py-2 text-sm text-ink hover:bg-warm-gray disabled:opacity-50'

export function ProjectEditor({ initial, saving, error, onSave, onCancel, onDelete }: ProjectEditorProps) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [summary, setSummary] = useState(initial?.summary ?? '')
  const [sections, setSections] = useState(() => splitProjectSections(initial?.document ?? { type: 'doc' }))
  const [activeId, setActiveId] = useState(() => sections[0]?.id ?? '')
  const [busyIds, setBusyIds] = useState<string[]>([])
  const [thumbnailFile, setThumbnailFile] = useState<File>()
  const [thumbnailPreview, setThumbnailPreview] = useState<string>()
  const [mediaError, setMediaError] = useState<string>()
  const [preview, setPreview] = useState(false)
  const [thumbnailDrag, setThumbnailDrag] = useState(false)
  const mediaBusy = busyIds.length > 0
  const document = joinProjectSections(sections)

  useEffect(() => () => { if (thumbnailPreview) URL.revokeObjectURL(thumbnailPreview) }, [thumbnailPreview])

  function chooseThumbnail(file?: File) {
    if (!file) return
    if (!THUMBNAIL_TYPES.has(file.type) && !(file.type === '' && /\.(png|jpe?g|webp|gif)$/i.test(file.name))) return setMediaError('Choose a JPEG, PNG, WebP, or GIF thumbnail.')
    if (file.size > MAX_IMAGE_SIZE) return setMediaError('Thumbnails must be 1 MB or smaller.')
    setMediaError(undefined)
    setThumbnailFile(file)
    setThumbnailPreview(URL.createObjectURL(file))
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (mediaBusy || saving) return
    setMediaError(undefined)
    try {
      // Limits apply across the complete project, including separate sections.
      validateMedia(document)
      onSave({ title, summary, document, thumbnailFile })
    } catch (cause) {
      setMediaError(cause instanceof EditorError ? cause.message : 'Could not prepare this project. Please try again.')
    }
  }

  function updateSection(updated: ProjectSection) {
    setSections((current) => current.map((section) => section.id === updated.id ? updated : section))
  }
  function addSection() {
    const id = crypto.randomUUID()
    setSections((current) => [...current, { id, title: '', layout: 'stacked', content: { type: 'doc', content: [] } }])
    setActiveId(id)
  }
  function moveSection(id: string, direction: -1 | 1) {
    setSections((current) => {
      const from = current.findIndex((section) => section.id === id)
      const to = from + direction
      if (from < 0 || to < 0 || to >= current.length) return current
      const reordered = [...current]
      const moved = reordered.splice(from, 1)[0]
      reordered.splice(to, 0, moved)
      return reordered
    })
  }
  function removeSection(section: ProjectSection) {
    if ((hasVisibleContent(section.content) || section.title.trim()) && !window.confirm('Remove this section and its content?')) return
    setSections((current) => current.filter((item) => item.id !== section.id))
    if (activeId === section.id) setActiveId(sections.find((item) => item.id !== section.id)?.id ?? '')
  }

  const cover = thumbnailPreview ?? initial?.thumbnailUrl
  const presentation = splitHeroModel(document, !!cover)
  const shownError = mediaError ?? error
  const thumbnail = (
    <div>
      <label
        onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = saving ? 'none' : 'copy'; if (!saving) setThumbnailDrag(true) }}
        onDragLeave={() => setThumbnailDrag(false)}
        onDrop={(event) => { event.preventDefault(); event.stopPropagation(); setThumbnailDrag(false); if (!saving) chooseThumbnail(event.dataTransfer.files[0]) }}
        className={`group relative block cursor-pointer rounded-2xl focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-taupe ${thumbnailDrag ? 'ring-2 ring-taupe' : ''}`}>
        {cover ? <>
          <img src={cover} alt="Project thumbnail" className={COVER_CLASS} />
          <span className="absolute right-3 bottom-3 inline-flex items-center gap-2 rounded-full bg-ink/80 px-3 py-2 text-xs text-white group-hover:bg-ink"><ImageUp size={16} aria-hidden="true" /> Change thumbnail</span>
        </> : <span className="flex min-h-44 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-beige bg-surface px-5 py-8 text-center text-sm text-taupe group-hover:bg-warm-gray/40"><ImageUp size={24} aria-hidden="true" />Add a thumbnail or drop an image (optional, up to 1 MB)</span>}
        <input type="file" aria-label="Thumbnail" accept=".png,.jpg,.jpeg,.webp,.gif,image/png,image/jpeg,image/webp,image/gif" onChange={(event) => { chooseThumbnail(event.target.files?.[0]); event.target.value = '' }} className="sr-only" />
      </label>
      {!cover && <p className="mt-3 text-xs leading-relaxed text-taupe">Without a cover image, your first 3D model becomes the main visual.</p>}
    </div>
  )
  return (
    <form onSubmit={handleSubmit} aria-label="Edit project">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-warm-gray py-4">
        <div><p className="font-mono text-xs uppercase tracking-widest text-taupe">Your project</p><p className="mt-1 text-sm text-taupe">A space for the story behind your work.</p></div>
        <button type="button" onClick={() => setPreview(!preview)} disabled={saving || mediaBusy} className={`${secondaryButtonClass} inline-flex items-center gap-2`}>{preview ? <Pencil size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}{preview ? 'Back to editing' : 'Preview'}</button>
      </div>
      <fieldset disabled={saving} className="min-w-0">
        <ProjectLayout
          cover={preview ? cover ? <img src={cover} alt="Project thumbnail" className={COVER_CLASS} /> : presentation.hero && <ProjectModelVisual node={presentation.hero} /> : thumbnail}
          title={preview ? <h1 className={TITLE_CLASS}>{title || 'Untitled project'}</h1> : <input aria-label="Title" placeholder="Project title" required maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} className={`${TITLE_CLASS} ${EDITABLE_CLASS} block w-full bg-transparent`} />}
          summary={preview ? summary && <p className={SUMMARY_CLASS}>{summary}</p> : <textarea aria-label="Summary" placeholder="A one or two line summary" required maxLength={200} rows={2} value={summary} onChange={(event) => setSummary(event.target.value)} className={`${SUMMARY_CLASS} ${EDITABLE_CLASS} mt-4 field-sizing-content block w-full resize-none bg-transparent`} />}
        >
          {preview ? <ProjectDescription content={presentation.document} /> : <div>
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-t border-warm-gray pt-8">
              <div><h2 className="text-3xl font-medium tracking-tight text-ink">Design notes</h2><p className="mt-2 max-w-xl text-sm leading-relaxed text-taupe">Tell your story in sections. Add only what you need; empty sections stay off your public page.</p></div>
              <span className="text-xs text-taupe">{sections.length} {sections.length === 1 ? 'section' : 'sections'}</span>
            </div>
            <div className="space-y-6">
              {sections.map((section, index) => <SectionEditor key={section.id} section={section} index={index} first={index === 0} last={index === sections.length - 1}
                active={activeId === section.id} saving={saving} locked={saving || mediaBusy} busy={busyIds.includes(section.id)}
                descriptionLabel={sections.length === 1 ? 'Description' : `Section ${index + 1} description`}
                onActivate={() => setActiveId(section.id)} onChange={updateSection}
                onMove={(direction) => moveSection(section.id, direction)} onRemove={() => removeSection(section)}
                onBusyChange={(busy) => setBusyIds((current) => busy ? [...new Set([...current, section.id])] : current.filter((id) => id !== section.id))}
                onError={setMediaError} />)}
            </div>
            <button type="button" disabled={saving || mediaBusy} onClick={addSection} className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-beige px-6 py-5 text-sm font-medium text-taupe hover:bg-warm-gray/40 disabled:opacity-50"><Plus size={18} aria-hidden="true" /> Add section</button>
          </div>}
        </ProjectLayout>
        <div className="sticky bottom-0 z-20 -mx-4 mt-12 border-t border-warm-gray bg-canvas/95 px-4 py-4 backdrop-blur">
          {shownError && <p role="alert" className="mb-3 text-sm text-red-700">{shownError}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={saving || mediaBusy} className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-surface hover:bg-ink/85 disabled:opacity-50">{saving ? 'Saving…' : initial ? 'Save changes' : 'Create project'}</button>
            <button type="button" onClick={onCancel} className={secondaryButtonClass}>Cancel</button>
            <p className="max-w-md text-xs leading-relaxed text-taupe">Saves to your public AT Protocol account. Images 1 MB each (up to 5), audio and 3D files 10 MB each.</p>
            {onDelete && <button type="button" disabled={saving || mediaBusy} onClick={() => { if (window.confirm('Delete this project? This can’t be undone.')) onDelete() }} className="ml-auto rounded-full px-4 py-2 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50">Delete project</button>}
          </div>
        </div>
      </fieldset>
    </form>
  )
}
