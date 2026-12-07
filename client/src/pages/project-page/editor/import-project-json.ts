import type { Editor, JSONContent } from '@tiptap/core'
import { EditorError, hasModel, validateMedia, walkDocument } from './media.ts'

const MAX_IMPORT_SIZE = 30 * 1024 * 1024

export async function importProjectJson(editor: Editor, file: File, position = editor.state.selection.to) {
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
    // imported media belongs to another record so never reuse its blob references
    walkDocument(content, (node) => {
      if (node.attrs) delete node.attrs.mediaCid
    })
    const current = editor.getJSON()
    validateMedia(
      editor.isEmpty ? content : { type: 'doc', content: [...(current.content ?? []), ...(content.content ?? [])] },
    )
    if (hasModel(content)) await import('@google/model-viewer')
    // replaces an empty document, otherwise adds to it at the cursor
    if (editor.isEmpty) editor.commands.setContent(content, { errorOnInvalidContent: true })
    else editor.commands.insertContentAt(position, content.content ?? [])
  }
