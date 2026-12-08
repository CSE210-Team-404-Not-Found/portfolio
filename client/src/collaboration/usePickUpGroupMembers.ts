import type { DidString } from '@atproto/lex'
import { useQueries } from '@tanstack/react-query'
import { useEffect } from 'react'
import type { Collaborator, Group } from '../lexicons/com/at-folio/project.ts'
import { groupMembersToAdd, isConnectingWithMe, isGroupOpen } from './group-invite.ts'
import { projectCopyQuery, useSaveCollaborators } from './useCollaborators.ts'

/**
 * Who to add from your saved group: members who have joined since and are connecting with you.
 * Gives back undefined while checking, or when you have no group. The group is done with
 * once it expires or nobody is left to add, and then `clearGroup` is true.
 */
function useGroupPickUp(
  myDid: DidString,
  projectId: string | undefined,
  collaborators: Collaborator[],
  group: Group | undefined,
) {
  const now = new Date()
  const open = group && isGroupOpen(group, now)
  const waiting = open ? groupMembersToAdd(group, collaborators) : []
  const joined = useQueries({
    queries: waiting.map((did) => projectCopyQuery(did, projectId)),
    combine: (results) => ({
      isPending: results.some((result) => result.isPending),
      // anyone whose check failed is left out, so the group stays open and they're checked again next time
      dids: waiting.filter((_, index) => isConnectingWithMe(results[index].data?.record ?? null, myDid, now)),
    }),
  })
  if (!group) return undefined
  if (!open) return { add: [], clearGroup: true }
  if (joined.isPending) return undefined
  return { add: joined.dids, clearGroup: joined.dids.length === waiting.length }
}

/**
 * While your copy has a group from a group invite, adds the members who join after you
 * to your list, then removes the group once it's done with. Runs while your project is open,
 * since only your own app can write to your copy.
 */
export function usePickUpGroupMembers(
  myDid: DidString,
  rkey: string,
  projectId: string | undefined,
  collaborators: Collaborator[],
  group: Group | undefined,
) {
  const pickUp = useGroupPickUp(myDid, projectId, collaborators, group)
  const { mutate } = useSaveCollaborators(myDid, rkey)
  // plain values, so the save only runs again when the outcome changes
  const add = pickUp?.add.join(',')
  const clearGroup = pickUp?.clearGroup

  useEffect(() => {
    if (add === undefined || (add === '' && !clearGroup)) return
    const invitedAt = new Date().toISOString() as Collaborator['invitedAt']
    const added = add === '' ? [] : (add.split(',') as DidString[]).map((did) => ({ did, invitedAt }))
    mutate({ collaborators: [...collaborators, ...added], group: clearGroup ? undefined : group })
  }, [add, clearGroup, collaborators, group, mutate])
}
