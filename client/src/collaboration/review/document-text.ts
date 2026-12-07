import type { JSONContent } from '@tiptap/core'

// how media shows up in the text, so adding or removing it counts as a change
function mediaLabel(node: JSONContent) {
  const alt = node.attrs?.alt ? `: ${node.attrs.alt}` : ''
  if (node.type === 'image') return `[Image${alt}]`
  if (node.type === 'audioRecording') return '[Audio recording]'
  if (node.type === 'model3d') return `[3D model${alt}]`
  if (node.type === 'youtube') return `[YouTube video: ${node.attrs?.src}]`
}

/**
 * Turns a description into plain text to compare, one block per paragraph.
 * Formatting like bold is left out, and media becomes a label like "[Image: Map]".
 * Media links aren't compared, since each copy points at its own owner's PDS.
 */
export function documentToText(document: JSONContent): string {
  const blocks: string[] = []
  function visit(node: JSONContent) {
    const label = mediaLabel(node)
    if (label) {
      blocks.push(label)
      if (typeof node.attrs?.caption === 'string' && node.attrs.caption.trim()) blocks.push(node.attrs.caption)
      return
    }
    // a block of text, like a paragraph, heading or list item
    if (node.content?.some((child) => child.type === 'text')) {
      blocks.push(node.content.map((child) => child.text ?? '').join(''))
      return
    }
    node.content?.forEach(visit)
  }
  visit(document)
  return blocks.join('\n\n')
}
