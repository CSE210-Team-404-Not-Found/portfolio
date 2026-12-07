import { useState } from 'react'
import { EditorContent } from '@tiptap/react'
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react'
import { LinkDialog } from './LinkDialog.tsx'
import { MediaControls } from './MediaControls.tsx'
import { FormattingControls } from './FormattingControls.tsx'
import { useProjectEditor } from './useProjectEditor.ts'
import { Button } from '../../../components/ui/Button.tsx'
import { SECTION_LAYOUTS, sectionLayout, type ProjectSection } from '../../../projects/sections.ts'

type SectionEditorProps = {
  section: ProjectSection
  index: number
  active: boolean
  first: boolean
  last: boolean
  saving: boolean
  locked: boolean
  busy: boolean
  descriptionLabel: string
  onActivate: () => void
  onChange: (section: ProjectSection) => void
  onMove: (direction: -1 | 1) => void
  onRemove: () => void
  onBusyChange: (busy: boolean) => void
  onError: (message: string | undefined) => void
}

const ICON_BUTTON = 'p-2 text-taupe disabled:opacity-30'

export function SectionEditor({
  section, index, active, first, last, saving, locked, busy, descriptionLabel,
  onActivate, onChange, onMove, onRemove, onBusyChange, onError,
}: SectionEditorProps) {
  const [linkDialogOpen, setLinkDialogOpen] = useState(false)
  const editor = useProjectEditor({
    content: section.content.content?.length ? section.content : undefined,
    saving,
    label: descriptionLabel,
    onUpdate: (content) => onChange({ ...section, content }),
    onFocus: onActivate,
    onMediaBusyChange: onBusyChange,
    onMediaError: onError,
  })

  return (
    <section aria-label={`Section ${index + 1}`} onFocusCapture={onActivate} onClick={onActivate}
      className={`rounded-2xl border p-4 transition-colors sm:p-6 ${active ? 'border-beige bg-surface' : 'border-warm-gray bg-canvas'}`}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-xs tracking-wider text-taupe">SECTION {String(index + 1).padStart(2, '0')}</p>
        <div className="flex items-center gap-1">
          <Button variant="secondary" size="sm" aria-label={`Move section ${index + 1} up`} disabled={first || locked} onClick={() => onMove(-1)} className={ICON_BUTTON}><ArrowUp size={17} aria-hidden="true" /></Button>
          <Button variant="secondary" size="sm" aria-label={`Move section ${index + 1} down`} disabled={last || locked} onClick={() => onMove(1)} className={ICON_BUTTON}><ArrowDown size={17} aria-hidden="true" /></Button>
          <Button variant="secondary" size="sm" aria-label={`Remove section ${index + 1}`} disabled={locked} onClick={onRemove} className={ICON_BUTTON}><Trash2 size={17} aria-hidden="true" /></Button>
        </div>
      </div>
      <div className="mb-5 grid items-end gap-4 sm:grid-cols-[1fr_auto]">
        <label className="min-w-0">
          <span className="mb-2 block text-xs text-taupe">Section title · optional</span>
          <input aria-label={`Section ${index + 1} title`} placeholder="Give this part a title…" value={section.title} disabled={saving}
            onChange={(event) => onChange({ ...section, title: event.target.value })}
            className="w-full border-b border-warm-gray bg-transparent pb-2 text-2xl font-medium tracking-tight outline-none placeholder:text-taupe/50 focus:border-taupe" />
        </label>
        <label>
          <span className="mb-2 block text-xs text-taupe">Layout</span>
          <select aria-label={`Section ${index + 1} layout`} value={section.layout} disabled={saving}
            onChange={(event) => onChange({ ...section, layout: sectionLayout(event.target.value) })}
            className="w-full rounded-lg border border-warm-gray bg-canvas px-3 py-2 text-sm outline-none focus:border-taupe">
            {SECTION_LAYOUTS.map((layout) => <option key={layout.value} value={layout.value}>{layout.label}</option>)}
          </select>
        </label>
      </div>
      {/* Retain mounted media controls, including a recording, when focus moves between sections. */}
      <div hidden={!active} className="mb-4 rounded-xl border border-warm-gray bg-canvas p-2">
        <div className="mb-1 border-b border-warm-gray pb-2">
          <FormattingControls editor={editor} onAddLink={() => setLinkDialogOpen(true)} />
        </div>
        <MediaControls editor={editor} disabled={saving} busy={busy} onBusyChange={onBusyChange} onError={onError} />
      </div>
      <EditorContent editor={editor} />
      {active && <p className="mt-3 text-xs leading-relaxed text-taupe">{section.layout === 'stacked'
        ? 'Write freely, add media, and click an image to adjust its size or crop.'
        : 'Add your text and media here. Preview arranges them in your chosen layout.'}</p>}
      {linkDialogOpen && <LinkDialog editor={editor} onClose={() => setLinkDialogOpen(false)} />}
    </section>
  )
}
