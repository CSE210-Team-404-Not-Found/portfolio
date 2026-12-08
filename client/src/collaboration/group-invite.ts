import { isDidString, type DidString } from '@atproto/lex'
import type { Collaborator, Group } from '../lexicons/com/at-folio/project.ts'

/**
 * A group invite, as its link carries it: everyone who joins through it is connected
 * with everyone else who does. The person who made it is in the link's path, not here.
 */
export type GroupInvite = {
  members: DidString[]
  expiresAt: Group['expiresAt']
}

const DAY_IN_MS = 24 * 60 * 60 * 1000
const OPEN_FOR_DAYS = 30
// the most a saved group can hold
const MAX_MEMBERS = 50

function daysFrom(now: Date, days: number) {
  return new Date(now.getTime() + days * DAY_IN_MS).toISOString() as Group['expiresAt']
}

/** The search params for a group invite link to these members, open for 30 days. */
export function groupInviteSearch(members: DidString[], now: Date) {
  return { group: members.join(','), expires: daysFrom(now, OPEN_FOR_DAYS) }
}

/** Reads a group invite link's search params. Gives back null if the link has been cut short or changed. */
export function readGroupInvite(group: string, expires: string | undefined): GroupInvite | null {
  const members = group.split(',')
  if (members.length > MAX_MEMBERS || !members.every(isDidString)) return null
  if (!expires || Number.isNaN(Date.parse(expires))) return null
  return { members, expiresAt: expires as Group['expiresAt'] }
}

/** False once a group invite or saved group has expired. */
export function isGroupOpen(group: { expiresAt: string }, now: Date) {
  return now.getTime() < Date.parse(group.expiresAt)
}

/** When a group saved on joining expires: the link's expiry, but never more than 30 days away. */
export function savedGroupExpiry(invite: GroupInvite, now: Date) {
  const latest = daysFrom(now, OPEN_FOR_DAYS)
  return Date.parse(invite.expiresAt) < Date.parse(latest) ? invite.expiresAt : latest
}

/** Members of your saved group who you haven't listed or skipped, so may still need adding. */
export function groupMembersToAdd(group: Group, collaborators: Collaborator[]) {
  const listed = collaborators.map((collaborator) => collaborator.did)
  return group.members.filter((did) => !listed.includes(did) && !group.skipped?.includes(did)) as DidString[]
}
