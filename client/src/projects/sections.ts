import type { JSONContent } from '@tiptap/core'

export const SECTION_LAYOUTS = [
  { value: 'stacked', label: 'Text & media' },
  { value: 'text-left', label: 'Text left · media right' },
  { value: 'text-right', label: 'Media left · text right' },
  { value: 'gallery', label: 'Two-column gallery' },
] as const

export type SectionLayout = (typeof SECTION_LAYOUTS)[number]['value']
export type ProjectSection = {
  id: string
  title: string
  layout: SectionLayout
  content: JSONContent
  // Preserve existing rich headings when their title hasn't been edited.
  heading?: JSONContent
}

export function sectionLayout(value: unknown): SectionLayout {
  return SECTION_LAYOUTS.find((layout) => layout.value === value)?.value ?? 'stacked'
}

export function nodeText(node: JSONContent): string {
  return node.text ?? node.content?.map(nodeText).join('') ?? ''
}

export function hasVisibleContent(node: JSONContent): boolean {
  if (['image', 'model3d', 'audioRecording', 'youtube', 'horizontalRule'].includes(node.type ?? '')) return true
  return !!node.text?.trim() || !!node.content?.some(hasVisibleContent)
}

/** H2s delimit sections; older documents remain ordinary, readable Tiptap JSON. */
export function splitProjectSections(document: JSONContent): ProjectSection[] {
  const sections: ProjectSection[] = []
  let current: ProjectSection | undefined
  for (const node of document.content ?? []) {
    if (node.type === 'heading' && node.attrs?.level === 2) {
      current = {
        id: String(node.attrs.sectionId || `section-${sections.length + 1}`),
        title: nodeText(node),
        layout: sectionLayout(node.attrs.sectionLayout),
        heading: node,
        content: { type: 'doc', content: [] },
      }
      sections.push(current)
    } else {
      if (!current) {
        current = { id: 'introduction', title: '', layout: 'stacked', content: { type: 'doc', content: [] } }
        sections.push(current)
      }
      current.content.content!.push(node)
    }
  }
  return sections.length ? sections : [{ id: 'introduction', title: '', layout: 'stacked', content: { type: 'doc', content: [] } }]
}

export function joinProjectSections(sections: ProjectSection[]): JSONContent {
  const content: JSONContent[] = []
  for (const section of sections) {
    // Empty authoring placeholders never become empty public sections.
    if (!hasVisibleContent(section.content)) continue
    if (section.title.trim() || section.heading || section.layout !== 'stacked' || section.id !== 'introduction' || content.length > 0) {
      content.push({
        type: 'heading',
        attrs: { ...section.heading?.attrs, level: 2, sectionId: section.id, sectionLayout: section.layout },
        content: section.heading && nodeText(section.heading) === section.title
          ? section.heading.content
          : section.title ? [{ type: 'text', text: section.title }] : [],
      })
    }
    content.push(...(section.content.content ?? []))
  }
  return { type: 'doc', content: content.length ? content : [{ type: 'paragraph' }] }
}

export function isMediaNode(node: JSONContent) {
  return ['image', 'model3d', 'audioRecording', 'youtube'].includes(node.type ?? '')
}

/** A cover takes priority; otherwise the first 3D block becomes the main visual. */
export function splitHeroModel(document: JSONContent, hasCover: boolean): { hero?: JSONContent; document: JSONContent } {
  if (hasCover) return { document }
  const index = document.content?.findIndex((node) => node.type === 'model3d') ?? -1
  if (index < 0) return { document }
  return {
    hero: document.content![index],
    document: { ...document, content: document.content!.filter((_, position) => position !== index) },
  }
}
