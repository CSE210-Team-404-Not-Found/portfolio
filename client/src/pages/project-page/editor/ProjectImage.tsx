import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react'
import { TextSelection } from '@tiptap/pm/state'
import { Crop, Expand, Grip, RotateCcw, X } from 'lucide-react'
import { presentationStyles, ratios } from './image-presentation.ts'

const controlClass = 'rounded-lg border border-warm-gray bg-surface px-2.5 py-1.5 text-xs text-ink hover:border-taupe focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-taupe'
const fieldClass = 'mt-1 block w-full rounded-lg border border-warm-gray bg-surface px-2.5 py-2 text-sm text-ink focus:outline-2 focus:outline-taupe'

function ImagePreview({ src, alt, caption, onClose }: { src: string; alt: string; caption: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current!
    if (typeof element.showModal === 'function') element.showModal()
    else element.setAttribute('open', '')
    return () => {
      if (typeof element.close === 'function') element.close()
    }
  }, [])
  return createPortal(
    <dialog
      ref={dialog}
      aria-label="Image preview"
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
      className="m-auto w-[min(94vw,80rem)] max-w-none rounded-2xl bg-surface p-4 text-ink shadow-xl backdrop:bg-ink/70 sm:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-4">
        <p className="text-sm text-taupe">{caption || alt || 'Project image'}</p>
        <button type="button" onClick={onClose} aria-label="Close image preview" className={`${controlClass} shrink-0`}><X size={18} /></button>
      </div>
      <img src={src} alt={alt} className="mx-auto max-h-[78vh] max-w-full object-contain" />
    </dialog>,
    document.body,
  )
}

export function ProjectImageView({ node, editor, selected, updateAttributes, getPos }: NodeViewProps) {
  const [optionsOpen, setOptionsOpen] = useState(false)
  const [cropOpen, setCropOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const resizing = useRef<{ x: number; width: number; container: number } | null>(null)
  const { value, figure, viewport, image } = presentationStyles(node.attrs)
  const editable = editor.isEditable
  const controlsVisible = editable && (selected || optionsOpen)
  const src = String(node.attrs.src ?? '')
  const alt = String(node.attrs.alt ?? '')

  function selectImage() {
    if (!editable) { setPreviewOpen(true); return }
    const position = getPos()
    if (typeof position === 'number') editor.commands.setNodeSelection(position)
    setOptionsOpen(true)
  }

  function startResize(event: PointerEvent<HTMLButtonElement>) {
    event.preventDefault()
    const container = event.currentTarget.closest('.ProseMirror')?.getBoundingClientRect().width ?? 1
    resizing.current = { x: event.clientX, width: value.widthPercent, container }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function closeOptions() {
    setOptionsOpen(false)
    const position = Math.min(editor.state.doc.content.size, (getPos() ?? 0) + node.nodeSize)
    editor.view.dispatch(editor.state.tr.setSelection(TextSelection.near(editor.state.doc.resolve(position))))
  }

  return (
    <NodeViewWrapper className="group relative my-8 max-w-full" data-project-image="" contentEditable={false}>
      <figure style={figure}>
      <div className="relative">
        <button
          type="button"
          onClick={selectImage}
          aria-label={editable ? `Edit image: ${alt || 'Project image'}` : `Expand image: ${alt || 'Project image'}`}
          className={`relative block w-full overflow-hidden rounded-xl bg-warm-gray/30 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-taupe `}
          style={viewport}
        >
          <img src={src} alt={alt} title={node.attrs.title ?? undefined} style={image} draggable={false} />
          <span className="absolute right-3 bottom-3 flex items-center gap-1.5 rounded-full bg-surface/95 px-3 py-1.5 text-xs text-ink opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
            <Expand size={13} aria-hidden="true" />{editable ? 'Image options' : 'View image'}
          </span>
        </button>
        {editable && (
          <button
            type="button"
            aria-label="Drag to resize image"
            title="Drag to resize image"
            onPointerDown={startResize}
            onPointerMove={(event) => {
              const start = resizing.current
              if (start) updateAttributes({ widthPercent: Math.round(Math.min(100, Math.max(20, start.width + (event.clientX - start.x) / start.container * 100))) })
            }}
            onPointerUp={() => { resizing.current = null }}
            onPointerCancel={() => { resizing.current = null }}
            className="absolute -right-2 -bottom-2 z-10 touch-none rounded-full border border-taupe bg-surface p-1.5 text-taupe opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
          ><Grip size={16} aria-hidden="true" /></button>
        )}
      </div>
      {value.caption && <figcaption className="mt-3 text-sm leading-relaxed break-words text-taupe">{value.caption}</figcaption>}
      </figure>

      {controlsVisible && (
        <div aria-label="Image options" className="mt-5 space-y-4 rounded-xl border border-warm-gray bg-surface p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium uppercase tracking-widest text-taupe">Image options</span>
            <button type="button" aria-label="Close image options" className={controlClass} onClick={closeOptions}><X size={15} /></button>
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Image width">
            {[[35, 'Small'], [65, 'Medium'], [100, 'Full width']].map(([width, label]) => (
              <button key={width} type="button" aria-pressed={value.widthPercent === width} onClick={() => updateAttributes({ widthPercent: width })} className={`${controlClass} aria-pressed:border-taupe aria-pressed:bg-warm-gray`}>{label}</button>
            ))}
            <label className="ml-auto flex items-center gap-2 text-xs text-taupe">Width
              <input aria-label="Image width percent" type="range" min={20} max={100} value={value.widthPercent} onChange={(event) => updateAttributes({ widthPercent: Number(event.target.value) })} className="w-20 accent-taupe" />
              <span className="w-9 tabular-nums">{Math.round(value.widthPercent)}%</span>
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-xs text-taupe">Alignment
              <select aria-label="Image alignment" value={value.align} onChange={(event) => updateAttributes({ align: event.target.value })} className={controlClass}>
                <option value="left">Left</option><option value="center">Center</option><option value="right">Right</option>
              </select>
            </label>
            <button type="button" aria-expanded={cropOpen} onClick={() => setCropOpen(!cropOpen)} className={`${controlClass} inline-flex items-center gap-1.5`}><Crop size={14} aria-hidden="true" />Crop & focus</button>
            <button type="button" onClick={() => updateAttributes({ aspectRatio: 'original', focalX: 50, focalY: 50, zoom: 1 })} className={`${controlClass} inline-flex items-center gap-1.5`}><RotateCcw size={14} aria-hidden="true" />Reset crop</button>
          </div>
          {cropOpen && (
            <div className="space-y-3 rounded-lg bg-canvas p-3">
              <label className="block text-xs text-taupe">Crop ratio
                <select aria-label="Crop ratio" value={value.aspectRatio} onChange={(event) => updateAttributes({ aspectRatio: event.target.value, ...(event.target.value === 'original' ? { zoom: 1 } : {}) })} className={fieldClass}>
                  {ratios.map((ratio) => <option key={ratio} value={ratio}>{ratio === 'original' ? 'Original · show entire image' : ratio}</option>)}
                </select>
              </label>
              {value.aspectRatio !== 'original' && <div className="grid gap-3 sm:grid-cols-3">
                {[
                  { label: 'Horizontal focus', key: 'focalX', min: 0, max: 100, step: 1, value: value.focalX },
                  { label: 'Vertical focus', key: 'focalY', min: 0, max: 100, step: 1, value: value.focalY },
                  { label: 'Crop zoom', key: 'zoom', min: 1, max: 3, step: 0.05, value: value.zoom },
                ].map((control) => <label key={control.key} className="block text-xs text-taupe">{control.label}<input aria-label={control.label} type="range" min={control.min} max={control.max} step={control.step} value={control.value} onChange={(event) => updateAttributes({ [control.key]: Number(event.target.value) })} className="mt-2 block w-full accent-taupe" /></label>)}
              </div>}
              <p className="text-xs text-taupe">The original image is kept. Reset the crop at any time.</p>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-taupe">Caption (optional)<input aria-label="Image caption" value={value.caption} onChange={(event) => updateAttributes({ caption: event.target.value })} className={fieldClass} placeholder="What does this image show?" /></label>
            <label className="text-xs text-taupe">Alternative text<input aria-label="Image alternative text" value={alt} onChange={(event) => updateAttributes({ alt: event.target.value })} className={fieldClass} placeholder="Describe the image for screen readers" /></label>
          </div>
        </div>
      )}
      {previewOpen && <ImagePreview src={src} alt={alt} caption={value.caption} onClose={() => setPreviewOpen(false)} />}
    </NodeViewWrapper>
  )
}
