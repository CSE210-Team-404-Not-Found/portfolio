import { useEffect, useState, type ReactNode } from 'react'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import { ArrowDown, ArrowUp, Bold, Heading3, Italic, Link as LinkIcon, List, ListOrdered, Trash2 } from 'lucide-react'
import { DOCUMENT_CLASS, isYoutubeUrl, projectExtensions } from './extensions.ts'
import { LinkDialog } from './LinkDialog.tsx'
import { EditorError, insertMediaFile } from './media.ts'
import { MediaControls } from './MediaControls.tsx'
import { importProjectJson } from './import-project-json.ts'
import { SECTION_LAYOUTS, sectionLayout, type ProjectSection } from './sections.ts'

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

const ICON_BUTTON = 'rounded-lg p-2 text-taupe hover:bg-warm-gray hover:text-ink disabled:opacity-30'

export function SectionEditor({
  section, index, active, first, last, saving, locked, busy, descriptionLabel,
  onActivate, onChange, onMove, onRemove, onBusyChange, onError,
}: SectionEditorProps) {
  const [linkDialogOpen, setLinkDialogOpen] = useState(false)
  const editor = useEditor({
    extensions: projectExtensions(),
    content: section.content.content?.length ? section.content : '<p></p>',
    onUpdate: ({ editor }) => onChange({ ...section, content: editor.getJSON() }),
    onFocus: onActivate,
    editorProps: {
      handlePaste: (view, event) => {
        if (!view.editable) return false
        const src = event.clipboardData?.getData('text/plain').trim()
        if (!src || !isYoutubeUrl(src)) return false
        view.dispatch(view.state.tr.replaceSelectionWith(view.state.schema.nodes.youtube.create({ src })))
        return true
      },
      handleDOMEvents: { dragover: (_view, event) => { if (event.dataTransfer?.types.includes('Files')) { event.preventDefault(); return true } return false } },
      handleDrop: (view, event, _slice, moved) => {
        const file = event.dataTransfer?.files[0]
        if (moved || !file) return false
        event.preventDefault()
        if (!view.editable || saving) return true
        const position = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos
        onBusyChange(true)
        onError(undefined)
        void (file.name.toLowerCase().endsWith('.json') ? importProjectJson(editor, file, position) : insertMediaFile(editor, file, position))
          .catch((cause) => onError(cause instanceof EditorError ? cause.message : 'Could not add this file.'))
          .finally(() => onBusyChange(false))
        return true
      },
      attributes: {
        role: 'textbox',
        'aria-label': descriptionLabel,
        'aria-multiline': 'true',
        class: `min-h-40 rounded-xl border border-warm-gray bg-surface p-4 outline-none focus:border-taupe sm:p-6 ${DOCUMENT_CLASS}`,
      },
    },
  })

  const formatting = useEditorState({
    editor,
    selector: ({ editor }) => ({
      subheading: editor.isActive('heading', { level: 3 }),
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      bulletList: editor.isActive('bulletList'),
      orderedList: editor.isActive('orderedList'),
      link: editor.isActive('link'),
    }),
  })

  useEffect(() => { editor.setEditable(!saving) }, [editor, saving])

  function toolbarButton(label: string, pressed: boolean, icon: ReactNode, run: () => void) {
    return (
      <button type="button" aria-label={label} title={label} aria-pressed={pressed} disabled={saving}
        onMouseDown={(event) => event.preventDefault()} onClick={run}
        className={`${ICON_BUTTON} aria-pressed:bg-warm-gray aria-pressed:text-ink`}>
        {icon}
      </button>
    )
  }

  return (
    <section aria-label={`Section ${index + 1}`} onFocusCapture={onActivate} onClick={onActivate}
      className={`rounded-2xl border p-4 transition-colors sm:p-6 ${active ? 'border-beige bg-surface' : 'border-warm-gray bg-canvas'}`}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="font-mono text-xs tracking-wider text-taupe">SECTION {String(index + 1).padStart(2, '0')}</p>
        <div className="flex items-center gap-1">
          <button type="button" aria-label={`Move section ${index + 1} up`} disabled={first || locked} onClick={() => onMove(-1)} className={ICON_BUTTON}><ArrowUp size={17} aria-hidden="true" /></button>
          <button type="button" aria-label={`Move section ${index + 1} down`} disabled={last || locked} onClick={() => onMove(1)} className={ICON_BUTTON}><ArrowDown size={17} aria-hidden="true" /></button>
          <button type="button" aria-label={`Remove section ${index + 1}`} disabled={locked} onClick={onRemove} className={ICON_BUTTON}><Trash2 size={17} aria-hidden="true" /></button>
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
        <div role="group" aria-label="Text formatting" className="mb-1 flex flex-wrap gap-1 border-b border-warm-gray pb-2">
          {toolbarButton('Subheading', formatting.subheading, <Heading3 size={19} aria-hidden="true" />, () => editor.chain().focus().toggleHeading({ level: 3 }).run())}
          {toolbarButton('Bold', formatting.bold, <Bold size={19} aria-hidden="true" />, () => editor.chain().focus().toggleBold().run())}
          {toolbarButton('Italic', formatting.italic, <Italic size={19} aria-hidden="true" />, () => editor.chain().focus().toggleItalic().run())}
          {toolbarButton('Bullet list', formatting.bulletList, <List size={19} aria-hidden="true" />, () => editor.chain().focus().toggleBulletList().run())}
          {toolbarButton('Numbered list', formatting.orderedList, <ListOrdered size={19} aria-hidden="true" />, () => editor.chain().focus().toggleOrderedList().run())}
          {toolbarButton('Add link', formatting.link, <LinkIcon size={19} aria-hidden="true" />, () => setLinkDialogOpen(true))}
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
