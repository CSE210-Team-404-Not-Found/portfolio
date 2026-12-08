import type { DidString } from '@atproto/lex'
import { queryOptions, skipToken, useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { updateRecord } from '../atproto/records.ts'
import projectLexicon, { type Collaborator, type EditCount, type Group } from '../lexicons/com/at-folio/project.ts'
import { signedInClient } from '../atproto/pds-client.ts'
import { queryKeys } from '../query/keys.ts'
import { getCollaborationStatus } from './collaboration-status.ts'
import { compareEditCounts, type EditComparison } from './edit-counts.ts'
import { findProjectCopy } from './find-project-copy.ts'

/**
 * The query for someone's copy of a project, or null if they don't have one.
 * Every hook below shares it, so each collaborator's copy is only downloaded once.
 */
export function projectCopyQuery(did: DidString | undefined, projectId: string | undefined) {
  return queryOptions({
    queryKey: queryKeys.projectCopy.one(did, projectId),
    // projects made before collaboration have no projectId until they're saved
    queryFn: did && projectId ? () => findProjectCopy(did, projectId) : skipToken,
  })
}

/** Finds someone's copy of a project, or null if they don't have one. */
export function useProjectCopy(did: DidString | undefined, projectId: string | undefined) {
  return useQuery(projectCopyQuery(did, projectId))
}

/** Checks whether a collaborator you listed has joined, by reading their copy of the project. */
export function useCollaborationStatus(theirDid: DidString, projectId: string | undefined, myDid: DidString) {
  return useQuery({
    ...projectCopyQuery(theirDid, projectId),
    select: (theirCopy) => getCollaborationStatus(theirCopy?.record ?? null, myDid),
  })
}

/** Of the people `listedBy` lists, which ones have joined. */
export function useJoinedCollaborators(dids: DidString[], projectId: string | undefined, listedBy: DidString) {
  return useQueries({
    queries: dids.map((did) => projectCopyQuery(did, projectId)),
    combine: (results) => ({
      isPending: results.some((result) => result.isPending),
      // anyone whose check failed is left out, they can be added later
      joinedDids: dids.filter(
        (_, index) => getCollaborationStatus(results[index].data?.record ?? null, listedBy) === 'joined',
      ),
    }),
  })
}

/** A joined collaborator whose copy has edits yours is missing. */
export type CollaboratorUpdate = { did: DidString; comparison: Exclude<EditComparison, 'up-to-date'> }

/** Which of your joined collaborators have changes you don't have yet. */
export function useCollaboratorUpdates(
  myDid: DidString,
  myEdits: EditCount[],
  collaborators: Collaborator[],
  projectId: string | undefined,
) {
  const dids = collaborators.map((collaborator) => collaborator.did)
  return useQueries({
    queries: dids.map((did) => projectCopyQuery(did, projectId)),
    combine: (results) =>
      dids.flatMap((did, index): CollaboratorUpdate[] => {
        const theirCopy = results[index].data?.record ?? null
        // only take changes from people who list you back
        if (getCollaborationStatus(theirCopy, myDid) !== 'joined') return []
        const comparison = compareEditCounts(myEdits, theirCopy!.edits ?? [])
        return comparison === 'up-to-date' ? [] : [{ did, comparison }]
      }),
  })
}

/** Your collaborator list, and your group with it, removed when left out. */
export type CollaboratorsInput = { collaborators: Collaborator[]; group?: Group }

/** Replaces the collaborator list and group on the signed in user's copy of a project. */
async function saveCollaborators(did: DidString, rkey: string, { collaborators, group }: CollaboratorsInput) {
  const client = await signedInClient(did)
  await updateRecord(client, projectLexicon, { rkey }, (existing) => {
    const record = {
      ...existing,
      // projects made before collaboration get one here, since collaborators find each other's copies by it
      projectId: existing.projectId ?? crypto.randomUUID(),
      collaborators,
      group,
    }
    // a field can't be saved as undefined, so a group that's done with is left out
    if (!group) delete record.group
    return record
  })
}

/**
 * Saves the signed in user's collaborator list for a project.
 * This isn't an edit to the project's content, so the edit counts stay the same.
 */
export function useSaveCollaborators(did: DidString, rkey: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CollaboratorsInput) => saveCollaborators(did, rkey, input),
    // load the project again so the page shows the new list
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.project.one(did, rkey) }),
  })
}
