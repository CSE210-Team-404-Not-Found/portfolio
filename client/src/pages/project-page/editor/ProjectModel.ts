import { Node } from '@tiptap/core'
import type { DOMOutputSpec } from '@tiptap/pm/model'

const sizes = { compact: '16rem', standard: '24rem', large: '36rem' } as const
type ModelSize = keyof typeof sizes

function displaySize(value: unknown): ModelSize {
  return value === 'compact' || value === 'large' ? value : 'standard'
}

function viewerElement(element: HTMLElement) {
  return element.matches('model-viewer') ? element : element.querySelector('model-viewer')
}

/** The same interactive GLB block in the editor and on public project pages. */
export const ProjectModel = Node.create({
  name: 'model3d',
  group: 'block',
  atom: true,
  addAttributes() {
    return {
      src: { default: null, parseHTML: (element: HTMLElement) => viewerElement(element)?.getAttribute('src') },
      alt: { default: '', parseHTML: (element: HTMLElement) => viewerElement(element)?.getAttribute('alt') ?? '' },
      mediaCid: { default: null, rendered: false, parseHTML: (element: HTMLElement) => element.getAttribute('data-media-cid') },
      caption: { default: '', rendered: false, parseHTML: (element: HTMLElement) => element.querySelector('figcaption')?.textContent ?? '' },
      displaySize: { default: 'standard', rendered: false, parseHTML: (element: HTMLElement) => displaySize(element.getAttribute('data-display-size')) },
    }
  },
  parseHTML: () => [{ tag: 'figure[data-project-model]' }, { tag: 'model-viewer[src]' }],
  renderHTML({ node }) {
    const size = displaySize(node.attrs.displaySize)
    const children: DOMOutputSpec[] = [
      ['model-viewer', {
        src: node.attrs.src,
        alt: node.attrs.alt || 'Interactive 3D model',
        'camera-controls': '', 'disable-pan': '', 'touch-action': 'none',
        style: `display:block;width:100%;height:${sizes[size]};border-radius:0.75rem;background:#e9e5df`,
      }],
    ]
    if (node.attrs.caption) children.push(['figcaption', { style: 'margin-top:0.75rem;font-size:0.875rem' }, String(node.attrs.caption)])
    return ['figure', { 'data-project-model': '', 'data-display-size': size, ...(node.attrs.mediaCid ? { 'data-media-cid': node.attrs.mediaCid } : {}) }, ...children]
  },
  addNodeView() {
    return ({ node: initial, editor, getPos }) => {
      let node = initial
      const dom = document.createElement('figure')
      dom.contentEditable = 'false'
      dom.className = 'my-8 space-y-3'
      dom.setAttribute('data-project-model', '')
      const viewer = document.createElement('model-viewer')
      viewer.setAttribute('camera-controls', '')
      viewer.setAttribute('disable-pan', '')
      viewer.setAttribute('touch-action', 'none')
      viewer.style.touchAction = 'none'
      viewer.style.userSelect = 'none'
      dom.draggable = false
      dom.addEventListener('dragstart', (event) => event.preventDefault())
      viewer.addEventListener('pointerdown', (event) => event.stopPropagation())
      viewer.addEventListener('mousedown', (event) => event.stopPropagation())
      viewer.addEventListener('touchstart', (event) => event.stopPropagation(), { passive: true })
      viewer.className = 'block w-full rounded-xl bg-warm-gray/40'
      viewer.addEventListener('dragstart', (event) => event.preventDefault())
      const caption = document.createElement('figcaption')
      caption.className = 'text-sm text-taupe'
      const controls = document.createElement('div')
      controls.className = 'flex flex-wrap items-center gap-3'
      const reset = document.createElement('button')
      reset.type = 'button'
      reset.textContent = 'Reset view'
      reset.className = 'rounded-full border border-warm-gray bg-surface px-3 py-1.5 text-xs text-ink hover:border-taupe'
      reset.addEventListener('click', () => {
        viewer.setAttribute('camera-orbit', '0deg 75deg auto')
        viewer.setAttribute('camera-target', 'auto auto auto')
        viewer.setAttribute('field-of-view', 'auto')
        ;(viewer as HTMLElement & { jumpCameraToGoal?: () => void }).jumpCameraToGoal?.()
      })
      const hint = document.createElement('span')
      hint.textContent = 'Drag to rotate · scroll to zoom'
      hint.className = 'text-xs text-taupe'
      controls.append(reset, hint)

      const options = document.createElement('div')
      options.className = 'grid gap-3 rounded-xl border border-warm-gray bg-surface p-4 sm:grid-cols-[auto_1fr]'
      const sizeLabel = document.createElement('label')
      sizeLabel.textContent = '3D display size'
      sizeLabel.className = 'text-xs text-taupe'
      const select = document.createElement('select')
      select.setAttribute('aria-label', '3D display size')
      select.className = 'mt-1 block rounded-lg border border-warm-gray bg-canvas px-3 py-2 text-sm text-ink'
      for (const [value, label] of Object.entries({ compact: 'Compact', standard: 'Standard', large: 'Large' })) {
        const option = document.createElement('option')
        option.value = value
        option.textContent = label
        select.append(option)
      }
      sizeLabel.append(select)
      const captionLabel = document.createElement('label')
      captionLabel.textContent = 'Model caption (optional)'
      captionLabel.className = 'text-xs text-taupe'
      const input = document.createElement('input')
      input.setAttribute('aria-label', 'Model caption')
      input.placeholder = 'Describe this model'
      input.className = 'mt-1 block w-full rounded-lg border border-warm-gray bg-canvas px-3 py-2 text-sm text-ink'
      captionLabel.append(input)
      options.append(sizeLabel, captionLabel)

      function save(attributes: Record<string, unknown>) {
        const position = getPos()
        if (typeof position === 'number' && editor.isEditable) {
          editor.view.dispatch(editor.state.tr.setNodeMarkup(position, undefined, { ...node.attrs, ...attributes }))
        }
      }
      select.addEventListener('change', () => save({ displaySize: select.value }))
      input.addEventListener('input', () => save({ caption: input.value }))
      function render() {
        viewer.setAttribute('src', node.attrs.src)
        viewer.setAttribute('alt', node.attrs.alt || 'Interactive 3D model')
        viewer.style.height = sizes[displaySize(node.attrs.displaySize)]
        caption.textContent = node.attrs.caption || ''
        caption.hidden = !node.attrs.caption
        select.value = displaySize(node.attrs.displaySize)
        input.value = node.attrs.caption || ''
        options.hidden = !editor.isEditable
        select.disabled = !editor.isEditable
        input.disabled = !editor.isEditable
      }
      render()
      dom.append(viewer, controls, caption, options)
      return {
        dom,
        update(next) { if (next.type !== node.type) return false; node = next; render(); return true },
        stopEvent: () => true,
        ignoreMutation: () => true,
      }
    }
  },
})
