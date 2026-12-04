import type { DidString } from '@atproto/lex'
import type { EditCount } from '../lexicons/com/at-folio/project.ts'

/** Adds 1 to this person's edit count, or adds them with a count of 1. Called each time they save their copy. */
export function incrementEditCount(edits: EditCount[], did: DidString): EditCount[] {
  const theirs = edits.find((edit) => edit.did === did)
  if (!theirs) return [...edits, { did, count: 1 }]
  return edits.map((edit) => (edit === theirs ? { did, count: edit.count + 1 } : edit))
}

/**
 * How your copy compares to someone else's:
 * - up-to-date: theirs has no edits yours is missing (you're ahead, or the same)
 * - behind: theirs has every edit yours has, plus more
 * - diverged: you each have edits the other is missing, so you both changed it
 */
export type EditComparison = 'up-to-date' | 'behind' | 'diverged'

export function compareEditCounts(mine: EditCount[], theirs: EditCount[]): EditComparison {
  const countIn = (edits: EditCount[], did: string) => edits.find((edit) => edit.did === did)?.count ?? 0
  const theyHaveMore = theirs.some((edit) => edit.count > countIn(mine, edit.did))
  const iHaveMore = mine.some((edit) => edit.count > countIn(theirs, edit.did))
  if (!theyHaveMore) return 'up-to-date'
  return iHaveMore ? 'diverged' : 'behind'
}
