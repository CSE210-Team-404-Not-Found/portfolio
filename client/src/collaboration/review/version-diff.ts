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
}

// thumbnail urls name the file by its cid, which stays the same when it's copied to another pds
function thumbnailCid(url: string | undefined) {
  return url && new URL(url).searchParams.get('cid')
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
  return { fields, thumbnailChanged: thumbnailCid(mine.thumbnailUrl) !== thumbnailCid(theirs.thumbnailUrl) }
}
