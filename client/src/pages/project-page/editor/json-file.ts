import type { Editor, JSONContent } from '@tiptap/core'
import { EditorError, ensureModelViewer, validateMedia, walkDocument } from '../../../projects/media.ts'

const MAX_IMPORT_SIZE = 30 * 1024 * 1024

// blob references belong to the record the media was saved in, so they never travel with the file
function dropMediaCids(document: JSONContent) {
  walkDocument(document, (node) => {
    if (node.attrs) delete node.attrs.mediaCid
  })
}

/** Adds a Tiptap JSON file to the description: in place of an empty one, otherwise at the cursor. */
export async function importJson(editor: Editor, file: File, position = editor.state.selection.to) {
  if (!/\.json$/i.test(file.name) || file.size > MAX_IMPORT_SIZE) {
    throw new EditorError('Choose a Tiptap JSON file, up to 30 MB.')
  }
  let document
  try {
    document = editor.schema.nodeFromJSON(JSON.parse(await file.text()))
    if (document.type !== editor.schema.topNodeType) throw new Error('not a document')
    document.check()
  } catch {
    throw new EditorError('This is not a Tiptap document this editor supports.')
  }
  const content = document.toJSON() as JSONContent
  dropMediaCids(content)
  const current = editor.getJSON()
  validateMedia(
    editor.isEmpty ? content : { type: 'doc', content: [...(current.content ?? []), ...(content.content ?? [])] },
  )
  await ensureModelViewer(content)
  if (editor.isEmpty) editor.commands.setContent(content, { errorOnInvalidContent: true })
  else editor.commands.insertContentAt(position, content.content ?? [])
}

/** Downloads the description as `portfolio.json`, ready to import into another project. */
export function downloadJson(editor: Editor) {
  const content = editor.getJSON()
  dropMediaCids(content)
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' }),
  )
  const link = document.createElement('a')
  link.href = url
  link.download = 'portfolio.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
