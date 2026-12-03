import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import projectLexicon, { type Collaborator } from '../lexicons/com/at-folio/project.ts'
import { signedInClient } from '../profile/pds-client.ts'
import { getCollaborationStatus } from './collaboration-status.ts'
import { findProjectCopy } from './find-project-copy.ts'

/** Checks whether a collaborator you listed has joined, by reading their copy of the project. */
export function useCollaborationStatus(theirDid: string, projectId: string | undefined, myDid: string) {
  return useQuery({
    queryKey: ['collaborationStatus', theirDid, projectId, myDid],
    queryFn: async () => getCollaborationStatus(await findProjectCopy(theirDid, projectId!), myDid),
    // projects made before collaboration have no projectId until they're saved
    enabled: !!projectId,
    staleTime: 5 * 60 * 1000,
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
