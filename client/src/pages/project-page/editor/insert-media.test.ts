import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Editor } from '@tiptap/core'
import { projectExtensions } from '../../../projects/document-schema.ts'
import { MAX_IMAGE_SIZE, MAX_MEDIA_SIZE } from '../../../projects/media.ts'
import { insertMediaFile, insertMediaNode } from './insert-media.ts'

// the 3d viewer needs webgl, which jsdom doesn't have
vi.mock('@google/model-viewer', () => ({}))

const image = 'data:image/png;base64,aGVsbG8='

// a glb file starts with "glTF", version 2, then its length
function glbFile(name: string, version = 2) {
  const header = new DataView(new ArrayBuffer(12))
  header.setUint32(0, 0x46546c67, true)
  header.setUint32(4, version, true)
  header.setUint32(8, 12, true)
  return new File([header.buffer], name)
}

describe('adding media files', () => {
  let editor: Editor
  beforeEach(() => {
    editor = new Editor({ extensions: projectExtensions() })
  })
  afterEach(() => editor.destroy())

  const nodes = (type: string) => editor.getJSON().content!.filter((node) => node.type === type)

  it('adds an image at the cursor or at a position', async () => {
    editor.commands.setContent('<p>Before</p>')
    await insertMediaFile(editor, new File(['png'], 'photo.png', { type: 'image/png' }))
    expect(nodes('image')[0].attrs).toMatchObject({ src: 'data:image/png;base64,cG5n', alt: 'photo' })
    await insertMediaFile(editor, new File(['gif'], 'first.gif', { type: 'image/gif' }), 0)
    expect(editor.getJSON().content![0]).toMatchObject({ type: 'image', attrs: { alt: 'first' } })
  })

  it('adds a 3d model and shows it with model-viewer', async () => {
    await insertMediaFile(editor, glbFile('robot.glb'))
    const [model] = nodes('model3d')
    expect(model.attrs).toMatchObject({ src: expect.stringMatching(/^data:model\/gltf-binary;base64,/), alt: 'robot' })
    expect(editor.getHTML()).toContain('<model-viewer')
    const viewer = editor.view.dom.querySelector('model-viewer')!
    expect(viewer.getAttribute('src')).toBe(model.attrs!.src)
    // dragging spins the model rather than moving the block
    expect(viewer.dispatchEvent(new Event('dragstart', { cancelable: true }))).toBe(false)
  })

  it('refuses other files, big files, and broken models', async () => {
    const add = (file: File) => insertMediaFile(editor, file)
    await expect(add(new File(['x'], 'notes.txt', { type: 'text/plain' }))).rejects.toThrow('PNG, JPEG, WebP, GIF, or GLB')
    await expect(add(new File([new ArrayBuffer(MAX_IMAGE_SIZE + 1)], 'big.png', { type: 'image/png' }))).rejects.toThrow('1 MB')
    await expect(add(new File([new ArrayBuffer(MAX_MEDIA_SIZE + 1)], 'big.glb'))).rejects.toThrow('10 MB')
    await expect(add(glbFile('old.glb', 1))).rejects.toThrow('valid GLB')
    await expect(add(new File(['glTF'], 'short.glb'))).rejects.toThrow('valid GLB')
    expect(editor.isEmpty).toBe(true)
  })

  it('does nothing once the editor is gone', () => {
    editor.destroy()
    expect(() => insertMediaNode(editor, { type: 'image', attrs: { src: image, alt: '' } })).not.toThrow()
  })
})
