import { useState } from 'react'
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react'
import { orderProjects } from '../../profile/project-order.ts'
import type { Project } from '../../profile/useProjects.ts'
import { ProjectCard } from './ProjectCard.tsx'

type ProjectArrangementProps = {
  handle: string
  projects: Project[]
  onSave: (order: string[]) => Promise<unknown>
  onDone: () => void
}

const buttonClass = 'rounded-full border border-warm-gray px-4 py-2 text-sm text-ink hover:bg-warm-gray disabled:opacity-40'

export function ProjectArrangement({ handle, projects, onSave, onDone }: ProjectArrangementProps) {
  const [draftOrder, setDraftOrder] = useState(() => projects.map((project) => project.rkey))
  const [dragging, setDragging] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  // Include new arrivals, and leave out projects deleted while this view was open.
  const ordered = orderProjects(projects, draftOrder)

  function move(rkey: string, targetIndex: number) {
    const next = ordered.map((project) => project.rkey)
    const from = next.indexOf(rkey)
    if (saving || from < 0 || targetIndex < 0 || targetIndex >= next.length || from === targetIndex) return
    next.splice(from, 1)
    next.splice(targetIndex, 0, rkey)
    setDraftOrder(next)
    setAnnouncement(`${ordered[from].title} moved to position ${targetIndex + 1}.`)
  }

  async function save() {
    if (saving) return
    setSaving(true)
    setError(false)
    try {
      await onSave(ordered.map((project) => project.rkey))
      onDone()
    } catch {
      setError(true)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mt-6" aria-label="Arrange projects">
      <p className="text-sm leading-relaxed text-taupe">Drag cards or use the arrows to choose their order. New projects will follow your saved selection.</p>
      <p role="status" className="sr-only">{announcement}</p>
      <ul aria-label="Project order" className="mt-5 grid gap-6 sm:grid-cols-2">
        {ordered.map((project, index) => (
          <li
            key={project.rkey}
            draggable={!saving}
            onDragStart={(event) => {
              event.dataTransfer.setData('text/plain', project.rkey)
              event.dataTransfer.effectAllowed = 'move'
              setDragging(project.rkey)
            }}
            onDragOver={(event) => {
              if (!dragging || saving) return
              event.preventDefault()
              event.dataTransfer.dropEffect = 'move'
              setDropTarget(project.rkey)
            }}
            onDrop={(event) => {
              event.preventDefault()
              if (dragging) move(dragging, index)
              setDragging(null)
              setDropTarget(null)
            }}
            onDragEnd={() => { setDragging(null); setDropTarget(null) }}
            className={`min-w-0 rounded-xl border bg-surface p-3 ${dropTarget === project.rkey && dragging !== project.rkey ? 'border-taupe ring-1 ring-taupe' : 'border-warm-gray'} ${dragging === project.rkey ? 'opacity-50' : ''} ${saving ? '' : 'cursor-grab active:cursor-grabbing'}`}
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1 text-xs text-taupe"><GripVertical size={16} aria-hidden="true" />Move project</span>
              <div className="flex gap-1">
                <button type="button" disabled={saving || index === 0} aria-label={`Move ${project.title} earlier`} onClick={() => move(project.rkey, index - 1)} className="rounded-lg border border-warm-gray p-2 text-taupe hover:bg-warm-gray disabled:opacity-30"><ArrowUp size={16} aria-hidden="true" /></button>
                <button type="button" disabled={saving || index === ordered.length - 1} aria-label={`Move ${project.title} later`} onClick={() => move(project.rkey, index + 1)} className="rounded-lg border border-warm-gray p-2 text-taupe hover:bg-warm-gray disabled:opacity-30"><ArrowDown size={16} aria-hidden="true" /></button>
              </div>
            </div>
            <ProjectCard handle={handle} project={project} index={index} linked={false} />
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-4 text-sm text-red-700">Couldn't save the order. Your changes are still here. Check your connection and try again.</p>}
      <div className="mt-6 flex gap-3">
        <button type="button" disabled={saving} onClick={() => void save()} className="rounded-full bg-ink px-5 py-2 text-sm text-surface hover:bg-taupe disabled:opacity-50">{saving ? 'Saving…' : 'Save order'}</button>
        <button type="button" disabled={saving} onClick={onDone} className={buttonClass}>Cancel</button>
      </div>
    </div>
  )
}
