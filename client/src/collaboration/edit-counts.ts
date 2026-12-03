import type { DidString } from '@atproto/lex'
import type { EditCount } from '../lexicons/com/at-folio/project.ts'

/** Adds 1 to this person's edit count, or adds them with a count of 1. Called each time they save their copy. */
export function incrementEditCount(edits: EditCount[], did: DidString): EditCount[] {
  const theirs = edits.find((edit) => edit.did === did)
  if (!theirs) return [...edits, { did, count: 1 }]
  return edits.map((edit) => (edit === theirs ? { did, count: edit.count + 1 } : edit))
}
