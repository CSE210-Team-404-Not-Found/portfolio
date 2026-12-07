import type { DidString } from '@atproto/lex'
import type { Main as ProjectRecord } from '../lexicons/com/at-folio/project.ts'

/**
 * Where an invite stands, worked out from both people's records (never stored):
 * - pending: you list them, but they have no copy that lists you back
 * - joined: you list each other
 */
export type CollaborationStatus = 'pending' | 'joined'

const DAY_IN_MS = 24 * 60 * 60 * 1000
const PENDING_REMINDER_DAYS = 7

/** Pass in their copy of the project, or null if they don't have one. */
export function getCollaborationStatus(theirCopy: ProjectRecord | null, myDid: DidString): CollaborationStatus {
  const listsMe = theirCopy?.collaborators?.some((collaborator) => collaborator.did === myDid)
  return listsMe ? 'joined' : 'pending'
}

/** True once an invite is 7 or more days old, so the UI can point it out. */
export function isInviteOld(invitedAt: string, now: Date) {
  const ageInMs = now.getTime() - new Date(invitedAt).getTime()
  return ageInMs >= PENDING_REMINDER_DAYS * DAY_IN_MS
}
