import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import projectLexicon, { type Collaborator, type EditCount } from '../../lexicons/com/at-folio/project.ts'
import { signedInClient } from '../../profile/pds-client.ts'
import { queryKeys } from '../../query/keys.ts'
import { copyProject, type CopyProgress } from '../copy-project.ts'

// after either action your project page has to show the new version
function useRefreshMyProject(myDid: string, myRkey: string) {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.project.one(myDid, myRkey) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.projects(myDid) }),
    ])
}

type TakeChangesInput = {
  // your own collaborator list, kept as it is
  collaborators: Collaborator[]
  // leave out to save their edit counts, which is right when you're simply behind
  edits?: EditCount[]
}

/** Replaces your copy of the project with theirs. Gives back the mutation and how far the file copy has got. */
export function useTakeChanges(myDid: string, myRkey: string, theirDid: string, theirRkey: string) {
  const refresh = useRefreshMyProject(myDid, myRkey)
  const [progress, setProgress] = useState<CopyProgress>()
  const take = useMutation({
    mutationFn: ({ collaborators, edits }: TakeChangesInput) =>
      copyProject({
        fromDid: theirDid,
        fromRkey: theirRkey,
        myDid,
        intoRkey: myRkey,
        collaborators,
        edits,
        onProgress: setProgress,
      }),
    onSuccess: refresh,
  })
  return { take, progress }
}

/** Keeps your version, saving only new edit counts so collaborators are offered yours. */
export function useKeepMine(myDid: string, myRkey: string) {
  const refresh = useRefreshMyProject(myDid, myRkey)
  return useMutation({
    mutationFn: async (edits: EditCount[]) => {
      const client = await signedInClient(myDid)
      // put replaces the whole record so start from what's there
      const existing = (await client.get(projectLexicon, { rkey: myRkey })).value
      await client.put(projectLexicon, { ...existing, edits }, { rkey: myRkey })
    },
    onSuccess: refresh,
  })
}
