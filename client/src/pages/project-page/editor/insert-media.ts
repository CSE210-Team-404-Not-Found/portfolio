import type { Editor, JSONContent } from '@tiptap/core'
import {
  EditorError,
  ensureModelViewer,
  MAX_IMAGE_SIZE,
  MAX_MEDIA_SIZE,
  readDataUrl,
  validateMedia,
} from '../../../projects/media.ts'

// glb files start with "glTF", version 2, then the file's length
async function isGlb(file: File) {
  const buffer = await file.slice(0, 12).arrayBuffer()
  if (buffer.byteLength !== 12) return false
  const header = new DataView(buffer)
  return (
    header.getUint32(0, true) === 0x46546c67 &&
    header.getUint32(4, true) === 2 &&
    header.getUint32(8, true) === file.size
  )
}

/** Adds an image or 3D model file to the description, at `position` or the cursor. */
export async function insertMediaFile(editor: Editor, file: File, position?: number) {
  let type: string
  let blob: Blob = file
  if (['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
    if (file.size > MAX_IMAGE_SIZE) throw new EditorError('Images must be 1 MB or smaller.')
    type = 'image'
  } else if (/\.glb$/i.test(file.name)) {
    if (file.size > MAX_MEDIA_SIZE) throw new EditorError('3D files must be 10 MB or smaller.')
    if (!(await isGlb(file))) throw new EditorError('Choose a valid GLB 2.0 file.')
    blob = new Blob([file], { type: 'model/gltf-binary' })
    type = 'model3d'
  } else {
    throw new EditorError('Choose a PNG, JPEG, WebP, GIF, or GLB file.')
  }
  const node = { type, attrs: { src: await readDataUrl(blob), alt: file.name.replace(/\.[^.]+$/, '') } }
  await ensureModelViewer(node)
  insertMediaNode(editor, node, position)
}

/** Inserts a media node, as long as the document stays within the limits. */
export function insertMediaNode(editor: Editor, node: JSONContent, position?: number) {
  const current = editor.getJSON()
  validateMedia({ type: 'doc', content: [...(current.content ?? []), node] })
  if (editor.isDestroyed) return
  editor
    .chain()
    .focus()
    .insertContentAt(position ?? editor.state.selection.to, node)
    .run()
}
