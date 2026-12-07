import { useEffect, useState, type FormEvent } from 'react'
import { Eye, Pencil, Plus } from 'lucide-react'
import { messageOf, validateMedia } from '../../projects/media.ts'
import { Button } from '../../components/ui/Button.tsx'
import { SaveBar } from './editor/SaveBar.tsx'
import { ThumbnailPicker } from './editor/ThumbnailPicker.tsx'
import { EDITABLE_CLASS } from './editor/useProjectEditor.ts'
import { SectionEditor } from './editor/SectionEditor.tsx'
import { hasVisibleContent, joinProjectSections, splitProjectSections, splitHeroModel, type ProjectSection } from '../../projects/sections.ts'
import { COVER_CLASS, ProjectDescription, ProjectLayout, ProjectModelVisual, SUMMARY_CLASS, TITLE_CLASS } from './ProjectLayout.tsx'
import type { ProjectContent, ProjectDraft } from '../../projects/useProject.ts'

type ProjectEditorProps = {
  initial?: ProjectContent
  saving: boolean
  error?: string
  onSave: (draft: ProjectDraft) => void
  onCancel: () => void
  onDelete?: () => void
}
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
  const mediaBusy = busyIds.length > 0
  const document = joinProjectSections(sections)

  useEffect(() => () => { if (thumbnailPreview) URL.revokeObjectURL(thumbnailPreview) }, [thumbnailPreview])

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (mediaBusy || saving) return
    setMediaError(undefined)
    try {
      // Limits apply across the complete project, including separate sections.
      validateMedia(document)
      onSave({ title, summary, document, thumbnailFile })
    } catch (cause) {
      setMediaError(messageOf(cause, 'Could not prepare this project. Please try again.'))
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
      <ThumbnailPicker current={cover} disabled={saving} onError={setMediaError} onPick={(file) => {
        setThumbnailFile(file)
        setThumbnailPreview(URL.createObjectURL(file))
      }} />
      {!cover && <p className="mt-3 text-xs leading-relaxed text-taupe">Without a cover image, your first 3D model becomes the main visual.</p>}
    </div>
  )
  return (
    <form onSubmit={handleSubmit} aria-label="Edit project">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-warm-gray py-4">
        <div><p className="font-mono text-xs uppercase tracking-widest text-taupe">Your project</p><p className="mt-1 text-sm text-taupe">A space for the story behind your work.</p></div>
        <Button variant="secondary" onClick={() => setPreview(!preview)} disabled={saving || mediaBusy} className="inline-flex items-center gap-2">{preview ? <Pencil size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}{preview ? 'Back to editing' : 'Preview'}</Button>
      </div>
      <fieldset disabled={saving} className="min-w-0">
        <ProjectLayout
          cover={preview ? cover ? <img src={cover} alt="Project thumbnail" className={COVER_CLASS} /> : presentation.hero && <ProjectModelVisual node={presentation.hero} /> : thumbnail}
          title={preview ? <h1 className={TITLE_CLASS}>{title || 'Untitled project'}</h1> : <textarea aria-label="Title" placeholder="Project title" required maxLength={100} rows={1} value={title} onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault() }} onChange={(event) => setTitle(event.target.value.replace(/\n/g, ' '))} className={`${TITLE_CLASS} ${EDITABLE_CLASS} field-sizing-content block w-full resize-none bg-transparent`} />}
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
            <Button variant="secondary" disabled={saving || mediaBusy} onClick={addSection} className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-beige px-6 py-5 text-sm font-medium text-taupe hover:bg-warm-gray/40 disabled:opacity-50"><Plus size={18} aria-hidden="true" /> Add section</Button>
          </div>}
        </ProjectLayout>
        <SaveBar existing={initial !== undefined} saving={saving} busy={mediaBusy} error={shownError} onCancel={onCancel} onDelete={onDelete} />
      </fieldset>
    </form>
  )
}
