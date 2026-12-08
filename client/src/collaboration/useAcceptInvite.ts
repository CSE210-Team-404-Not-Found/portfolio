import type { DidString } from '@atproto/lex'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { Collaborator, Group } from '../lexicons/com/at-folio/project.ts'
import { queryKeys } from '../query/keys.ts'
import { copyProject, type CopyProgress } from './copy-project.ts'

/**
 * Accepts an invite by copying the inviter's project into the signed in user's PDS.
 * Gives back the mutation plus how far the copy has got. The mutation resolves to the new copy's rkey.
 */
export function useAcceptInvite(inviterDid: DidString, rkey: string, myDid: DidString) {
  const queryClient = useQueryClient()
  const [progress, setProgress] = useState<CopyProgress>()
  const accept = useMutation({
    // group is set when accepting a group invite
    mutationFn: ({ collaborators, group }: { collaborators: Collaborator[]; group?: Group }) =>
      copyProject({ fromDid: inviterDid, fromRkey: rkey, myDid, collaborators, group, onProgress: setProgress }),
    // the new copy shows up on your profile, and the invite now counts as joined
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.projects(myDid) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.projectCopy.all(myDid) }),
      ]),
  })
  return { accept, progress }
}
