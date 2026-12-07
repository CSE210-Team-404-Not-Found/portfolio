import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { Editor, type JSONContent } from '@tiptap/core'
import { EditorContent } from '@tiptap/react'
import { projectExtensions } from './document-schema.ts'

const src = 'data:image/png;base64,aGVsbG8='
const document: JSONContent = { type: 'doc', content: [{ type: 'image', attrs: { src, alt: 'Prototype' } }] }
const editors: Editor[] = []
function createEditor(content: string | JSONContent = document, editable = true) {
  const editor = new Editor({ extensions: projectExtensions(), content, editable })
  editors.push(editor)
  return editor
}
afterEach(() => { editors.forEach((editor) => editor.destroy()); editors.length = 0 })

describe('project image authoring', () => {
  it('keeps the original file while resizing and cropping, including after reopening the exported HTML', async () => {
    const editor = createEditor()
    const user = userEvent.setup()
    render(<EditorContent editor={editor} />)
    await user.click(await screen.findByRole('button', { name: 'Edit image: Prototype' }))
    await user.click(screen.getByRole('button', { name: /^Medium$/ }))
    await user.selectOptions(screen.getByLabelText('Image alignment'), 'left')
    await user.click(screen.getByRole('button', { name: 'Crop & focus' }))
    await user.selectOptions(screen.getByLabelText('Crop ratio'), '16:9')
    fireEvent.change(await screen.findByLabelText('Horizontal focus'), { target: { value: '25' } })
    fireEvent.change(screen.getByLabelText('Crop zoom'), { target: { value: '1.5' } })
    await user.type(screen.getByLabelText('Image caption'), 'Testing the first prototype')

    const attributes = { src, widthPercent: 65, align: 'left', aspectRatio: '16:9', focalX: 25, zoom: 1.5, caption: 'Testing the first prototype' }
    expect(editor.getJSON().content![0].attrs).toMatchObject(attributes)
    const exported = editor.getHTML()
    expect(exported).toContain('<figcaption')
    expect(exported).toMatch(/aspect-ratio:\s*16\/9/)
    expect(exported).toContain('scale(1.5)')
    const reopened = createEditor(exported)
    expect(reopened.getJSON().content!.filter((node) => node.type === 'image')).toHaveLength(1)
    expect(reopened.getJSON().content![0].attrs).toMatchObject(attributes)

    await user.click(screen.getByRole('button', { name: 'Reset crop' }))
    expect(editor.getJSON().content![0].attrs).toMatchObject({ src, widthPercent: 65, aspectRatio: 'original', focalX: 50, focalY: 50, zoom: 1 })
  })

  it('opens the original image for visitors and closes the accessible preview', async () => {
    const editor = createEditor(document, false)
    render(<EditorContent editor={editor} />)
    expect(screen.queryByLabelText('Image caption')).not.toBeInTheDocument()
    fireEvent.click(await screen.findByRole('button', { name: 'Expand image: Prototype' }))
    const dialog = screen.getByRole('dialog', { name: 'Image preview' })
    expect(dialog.querySelector('img')).toHaveAttribute('src', src)
    fireEvent(dialog, new Event('cancel', { bubbles: false, cancelable: true }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('loads older images without layout metadata without losing their source or alternative text', () => {
    const editor = createEditor('<p>Before</p><img src="https://example.com/image.png" alt="Old image"><p>After</p>')
    expect(editor.getJSON().content![1]).toMatchObject({ type: 'image', attrs: { src: 'https://example.com/image.png', alt: 'Old image', widthPercent: 100, aspectRatio: 'original' } })
    expect(editor.getText()).toContain('Before')
    expect(editor.getText()).toContain('After')
  })

  it('preserves section layout when exporting and reopening ordinary H2 headings', () => {
    const content: JSONContent = { type: 'doc', content: [{ type: 'heading', attrs: { level: 2, sectionId: 'process', sectionLayout: 'text-left' }, content: [{ type: 'text', text: 'Process' }] }] }
    const html = createEditor(content).getHTML()
    const reopened = createEditor(html)
    expect(reopened.getJSON().content![0]).toMatchObject({ attrs: { level: 2, sectionId: 'process', sectionLayout: 'text-left' } })
  })

  it('saves 3D display size and captions while retaining the GLB source', async () => {
    const editor = createEditor({ type: 'doc', content: [{ type: 'model3d', attrs: { src: 'https://example.com/prototype.glb', alt: 'Prototype model' } }] })
    render(<EditorContent editor={editor} />)
    fireEvent.change(await screen.findByLabelText('3D display size'), { target: { value: 'compact' } })
    fireEvent.input(screen.getByLabelText('Model caption'), { target: { value: 'Rotate to inspect the enclosure' } })
    expect(editor.getJSON().content![0].attrs).toMatchObject({ displaySize: 'compact', caption: 'Rotate to inspect the enclosure', src: 'https://example.com/prototype.glb' })
    const reopened = createEditor(editor.getHTML())
    expect(reopened.getJSON().content![0].attrs).toMatchObject({ displaySize: 'compact', caption: 'Rotate to inspect the enclosure' })
    fireEvent.click(screen.getByRole('button', { name: 'Reset view' }))
    expect(editor.view.dom.querySelector('model-viewer')).toHaveAttribute('camera-orbit', '0deg 75deg auto')
  })
  it('keeps project links in a separate tab with a URL hover hint', () => {
    const editor = createEditor('<p><a href="https://example.com/work">View work</a></p>', false)
    const link = editor.view.dom.querySelector('a')!
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(link).toHaveClass('hover:after:block', 'after:content-[attr(href)]')
  })

  it('keeps model pointer gestures inside the viewer instead of dragging the editor', () => {
    const editor = createEditor({ type: 'doc', content: [{ type: 'model3d', attrs: { src: 'https://example.com/model.glb' } }] })
    const viewer = editor.view.dom.querySelector('model-viewer')!
    let parentPointerDown = false
    editor.view.dom.addEventListener('pointerdown', () => { parentPointerDown = true })
    viewer.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    expect(parentPointerDown).toBe(false)
    expect(viewer).toHaveAttribute('touch-action', 'none')
    expect(viewer.dispatchEvent(new Event('dragstart', { bubbles: true, cancelable: true }))).toBe(false)
  })

})
