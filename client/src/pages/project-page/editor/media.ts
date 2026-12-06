import { generateHTML, type Editor, type JSONContent } from '@tiptap/core'
import { getBlobCidString, type BlobRef, type DidString } from '@atproto/lex'
import { getBlobUrl } from '../../../profile/blob-url.ts'
import { isYoutubeUrl, projectExtensions } from './extensions.ts'

export const MAX_MEDIA_SIZE = 10 * 1024 * 1024
export const MAX_IMAGE_SIZE = 1024 * 1024
export const MAX_DOCUMENT_SIZE = 500_000

const MEDIA_TYPES = new Set(['image', 'audioRecording', 'model3d'])

/** A problem the person can fix, so its message is shown to them as is. */
export class EditorError extends Error {}

export function readDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new EditorError('Could not read this file.'))
    reader.readAsDataURL(blob)
  })
}

export function dataUrlBlob(src: string) {
  const match = /^data:([^,]+);base64,([a-z0-9+/=\s]*)$/i.exec(src)
  if (!match) throw new EditorError('Unsupported media format.')
  const bytes = Uint8Array.from(atob(match[2]), (character) => character.charCodeAt(0))
  return new Blob([bytes], { type: match[1] })
}

export function walkDocument(document: JSONContent, visit: (node: JSONContent) => void) {
  visit(document)
  document.content?.forEach((node) => walkDocument(node, visit))
}

export function hasModel(document: JSONContent) {
  let found = false
  walkDocument(document, (node) => {
    if (node.type === 'model3d') found = true
  })
  return found
}

/** Loads the <model-viewer> element if the document has a 3D model. It's big, so it's only downloaded then. */
export async function ensureModelViewer(document: JSONContent) {
  if (hasModel(document)) await import('@google/model-viewer')
}

function mediaNodes(document: JSONContent) {
  const nodes: JSONContent[] = []
  walkDocument(document, (node) => {
    if (MEDIA_TYPES.has(node.type ?? '')) nodes.push(node)
  })
  return nodes
}

// new media is a data: url while editing; saved media is already on their pds
export function validateMedia(document: JSONContent) {
  let count = 0
  let images = 0
  let totalBytes = 0
  walkDocument(document, (node) => {
    for (const mark of node.marks ?? []) {
      if (mark.type === 'link' && !/^(https?:\/\/|mailto:)/i.test(String(mark.attrs?.href))) {
        throw new EditorError('Use an http://, https://, or mailto: link.')
      }
    }
    if (node.type === 'youtube' && !isYoutubeUrl(String(node.attrs?.src))) {
      throw new EditorError('Use a YouTube video URL.')
    }
    if (!MEDIA_TYPES.has(node.type ?? '')) return
    count++
    if (node.type === 'image') images++
    const src = String(node.attrs?.src ?? '')
    // already saved on a pds, which can be plain http on the local network
    if (node.attrs?.mediaCid || src.startsWith('https://')) return
    const blob = dataUrlBlob(src)
    totalBytes += blob.size
    const validMime =
      node.type === 'image'
        ? /^image\/(png|jpeg|webp|gif)$/
        : node.type === 'audioRecording'
          ? // the pds can report audio-only webm as video/webm
            /^(audio\/(webm|ogg|mp4|mpeg|wav)|video\/webm)(;.*)?$/
          : /^model\/gltf-binary$/
    if (!validMime.test(blob.type)) throw new EditorError('Unsupported media type.')
    if (blob.size > (node.type === 'image' ? MAX_IMAGE_SIZE : MAX_MEDIA_SIZE)) {
      throw new EditorError(
        'Images must be 1 MB or smaller; audio and 3D files must be 10 MB or smaller.',
      )
    }
  })
  if (totalBytes > 20 * 1024 * 1024) throw new EditorError('Keep embedded media under 20 MB in total.')
  if (images > 5) throw new EditorError('Add up to 5 images per project.')
  if (count > 20) throw new EditorError('Add up to 20 media blocks per project.')
}

/**
 * Uploads new media and points every media node at its blob on the pds.
 * The blob refs go on the record too, otherwise the pds doesn't keep the files.
 */
export async function prepareDocument(
  document: JSONContent,
  uploadBlob: (blob: Blob) => Promise<BlobRef>,
  did: DidString,
  pdsUrl: string,
  existing: BlobRef[],
) {
  validateMedia(document)
  const saved = structuredClone(document)
  const media: BlobRef[] = []
  // the same file added twice is only uploaded once
  const uploaded = new Map<string, BlobRef>()
  for (const node of mediaNodes(saved)) {
    const src = String(node.attrs?.src ?? '')
    let ref = existing.find((ref) => getBlobCidString(ref) === node.attrs?.mediaCid)
    if (!ref && src.startsWith('data:')) {
      ref = uploaded.get(src)
      if (!ref) {
        ref = await uploadBlob(dataUrlBlob(src))
        uploaded.set(src, ref)
      }
    }
    if (!ref) continue
    const cid = getBlobCidString(ref)
    if (!media.some((item) => getBlobCidString(item) === cid)) media.push(ref)
    node.attrs = { ...node.attrs, src: getBlobUrl(pdsUrl, did, ref), mediaCid: cid }
  }
  // media that was taken out of the document drops off the record here
  return { document: saved, media }
}

function byteLength(text: string) {
  return new TextEncoder().encode(text).byteLength
}

/**
 * Uploads the description twice: as Tiptap JSON, which this app reads, and as HTML for other apps.
 * Gives back both blob refs for the record. Media in the document should already point at the pds it's saved to.
 */
export async function uploadDocument(document: JSONContent, uploadBlob: (blob: Blob) => Promise<BlobRef>) {
  const jsonText = JSON.stringify(document)
  const htmlText = generateHTML(document, projectExtensions())
  if (byteLength(jsonText) > MAX_DOCUMENT_SIZE || byteLength(htmlText) > MAX_DOCUMENT_SIZE) {
    throw new EditorError('Description is too large to save (500 KB limit).')
  }
  return {
    tiptapJson: await uploadBlob(new Blob([jsonText], { type: 'application/json' })),
    tiptapHtml: await uploadBlob(new Blob([htmlText], { type: 'text/html' })),
  }
}

/** Points saved media at their current pds, in case they've moved since it was saved. */
export function hydrateDocument(document: JSONContent, did: DidString, pdsUrl: string, refs: BlobRef[]) {
  const hydrated = structuredClone(document)
  for (const node of mediaNodes(hydrated)) {
    if (!node.attrs?.mediaCid) continue
    const ref = refs.find((ref) => getBlobCidString(ref) === node.attrs?.mediaCid)
    if (!ref) throw new EditorError('A media reference is missing from this project.')
    node.attrs = { ...node.attrs, src: getBlobUrl(pdsUrl, did, ref) }
  }
  validateMedia(hydrated)
  return hydrated
}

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
