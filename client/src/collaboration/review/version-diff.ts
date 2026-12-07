import { diffWords, type ChangeObject } from 'diff'
import type { JSONContent } from '@tiptap/core'
import { documentToText } from './document-text.ts'

/** The parts of a project that are compared. */
export type ComparableProject = {
  title: string
  summary: string
  document: JSONContent
  thumbnailUrl?: string
}

/** One field that differs, split into unchanged, added and removed words for highlighting. */
export type FieldDiff = {
  field: 'Title' | 'Summary' | 'Description'
  parts: ChangeObject<string>[]
}

export type VersionDiff = {
  fields: FieldDiff[]
  thumbnailChanged: boolean
  layoutChanged?: boolean
}

// thumbnail urls name the file by its cid, which stays the same when it's copied to another pds
function thumbnailCid(url: string | undefined) {
  return url && new URL(url).searchParams.get('cid')
}

/** Compare presentation independently of the URLs rewritten when copying a project. */
function documentPresentation(node: JSONContent): unknown {
  let attributes: Record<string, unknown> | undefined
  const attrs = node.attrs ?? {}
  if (node.type === 'heading') {
    attributes = { level: attrs.level ?? 2 }
    if (attributes.level === 2) attributes.sectionLayout = attrs.sectionLayout ?? 'stacked'
  } else if (node.type === 'image') {
    attributes = {
      widthPercent: attrs.widthPercent ?? 100,
      align: attrs.align ?? 'center',
      aspectRatio: attrs.aspectRatio ?? 'original',
      focalX: attrs.focalX ?? 50,
      focalY: attrs.focalY ?? 50,
      zoom: attrs.zoom ?? 1,
    }
  } else if (node.type === 'model3d') {
    attributes = { displaySize: attrs.displaySize ?? 'standard' }
  }
  return {
    type: node.type,
    attributes,
    // Text is compared separately. Keep marks so a formatting-only edit is visible.
    marks: (node.marks ?? []).map((mark) => ({ type: mark.type, ...(mark.attrs ? { attrs: mark.attrs } : {}) })),
    content: (node.content ?? []).map(documentPresentation),
  }
}

/** What's different in their version of the project compared with yours. */
export function diffVersions(mine: ComparableProject, theirs: ComparableProject): VersionDiff {
  const compared = [
    { field: 'Title', mine: mine.title, theirs: theirs.title },
    { field: 'Summary', mine: mine.summary, theirs: theirs.summary },
    { field: 'Description', mine: documentToText(mine.document), theirs: documentToText(theirs.document) },
  ] as const
  const fields = compared
    .filter((text) => text.mine !== text.theirs)
    .map((text) => ({ field: text.field, parts: diffWords(text.mine, text.theirs) }))
  const layoutChanged = JSON.stringify(documentPresentation(mine.document)) !== JSON.stringify(documentPresentation(theirs.document))
  return {
    fields,
    thumbnailChanged: thumbnailCid(mine.thumbnailUrl) !== thumbnailCid(theirs.thumbnailUrl),
    ...(layoutChanged && { layoutChanged: true }),
  }
}
