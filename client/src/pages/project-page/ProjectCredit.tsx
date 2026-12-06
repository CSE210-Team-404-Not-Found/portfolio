import type { DidString } from '@atproto/lex'
import { Link } from '@tanstack/react-router'
import { Fragment } from 'react'
import { useJoinedCollaborators } from '../../collaboration/useCollaborators.ts'
import { useProfile } from '../../profile/useProfile.ts'
import type { ProjectContent } from '../../projects/useProject.ts'

// "with @carol, @dave" under the title: only people who list the owner back, so nobody can claim credit alone
export function ProjectCredit({ ownerDid, project }: { ownerDid: DidString; project: ProjectContent }) {
  const dids = project.collaborators.map((collaborator) => collaborator.did)
  const { joinedDids } = useJoinedCollaborators(dids, project.projectId, ownerDid)
  if (joinedDids.length === 0) return null

  return (
    <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
      with{' '}
      {joinedDids.map((did, index) => (
        <Fragment key={did}>
          {index > 0 && ', '}
          <ProfileLink did={did} />
        </Fragment>
      ))}
    </p>
  )
}

// their handle, linking to their profile once it has loaded
function ProfileLink({ did }: { did: DidString }) {
  const handle = useProfile(did).data?.handle
  if (!handle) return did
  return (
    <Link to="/profile/$handle" params={{ handle }} className="font-medium underline-offset-4 hover:underline">
      @{handle}
    </Link>
  )
}
