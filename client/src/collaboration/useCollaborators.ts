import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import projectLexicon, { type Collaborator } from '../lexicons/com/at-folio/project.ts'
import { signedInClient } from '../profile/pds-client.ts'
import { getCollaborationStatus } from './collaboration-status.ts'
import { findProjectCopy } from './find-project-copy.ts'

const FIVE_MINUTES = 5 * 60 * 1000

/**
 * The query for whether someone has joined a project with `listedBy`, by reading their copy.
 * Shared by useCollaborationStatus and useJoinedCollaborators so they reuse each other's results.
 */
function collaborationStatusQuery(theirDid: string, projectId: string | undefined, listedBy: string) {
  return {
    queryKey: ['collaborationStatus', theirDid, projectId, listedBy],
    queryFn: async () => {
      const theirCopy = await findProjectCopy(theirDid, projectId!)
      return getCollaborationStatus(theirCopy?.record ?? null, listedBy)
    },
    // projects made before collaboration have no projectId until they're saved
    enabled: !!projectId,
    staleTime: FIVE_MINUTES,
  }
}

/** Checks whether a collaborator you listed has joined, by reading their copy of the project. */
export function useCollaborationStatus(theirDid: string, projectId: string | undefined, myDid: string) {
  return useQuery(collaborationStatusQuery(theirDid, projectId, myDid))
}

/** Of the people `listedBy` lists, which ones have joined. Used to offer them to someone accepting an invite. */
export function useJoinedCollaborators(dids: string[], projectId: string | undefined, listedBy: string) {
  return useQueries({
    queries: dids.map((did) => collaborationStatusQuery(did, projectId, listedBy)),
    combine: (results) => ({
      isPending: results.some((result) => result.isPending),
      // anyone whose check failed is left out, they can be added later
      joinedDids: dids.filter((_, index) => results[index].data === 'joined'),
    }),
  })
}

/** Finds someone's copy of a project, or null if they don't have one. */
export function useProjectCopy(did: string | undefined, projectId: string | undefined) {
  return useQuery({
    queryKey: ['projectCopy', did, projectId],
    queryFn: () => findProjectCopy(did!, projectId!),
    enabled: !!did && !!projectId,
    staleTime: FIVE_MINUTES,
  })
}

/** Replaces the collaborator list on the signed in user's copy of a project. */
async function saveCollaborators(did: string, rkey: string, collaborators: Collaborator[]) {
  const client = await signedInClient(did)
  // put replaces the whole record so start from what's there
  const existing = (await client.get(projectLexicon, { rkey })).value
  const record = {
    ...existing,
    // projects made before collaboration get one here, since collaborators find each other's copies by it
    projectId: existing.projectId ?? crypto.randomUUID(),
    collaborators,
  }
  await client.put(projectLexicon, record, { rkey })
}

/**
 * Saves the signed in user's collaborator list for a project.
 * This isn't an edit to the project's content, so the edit counts stay the same.
 */
export function useSaveCollaborators(did: string, rkey: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (collaborators: Collaborator[]) => saveCollaborators(did, rkey, collaborators),
    // load the project again so the page shows the new list
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['project', did, rkey] }),
  })
}
