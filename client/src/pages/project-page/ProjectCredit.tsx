import type { DidString } from '@atproto/lex'
import { Link } from '@tanstack/react-router'
import { Fragment } from 'react'
import { useJoinedCollaborators } from '../../collaboration/useCollaborators.ts'
import { useProfile } from '../../profile/useProfile.ts'
import type { ProjectContent } from '../../projects/useProject.ts'

type ProjectCreditProps = {
  ownerDid: DidString
  project: ProjectContent
  // "by @owner" in front, for people who didn't come from the owner's profile
  byline?: boolean
}

// "by @alice with @carol, @dave" under the title: only people who list the owner back, so nobody can claim credit alone
export function ProjectCredit({ ownerDid, project, byline }: ProjectCreditProps) {
  const dids = project.collaborators.map((collaborator) => collaborator.did)
  const { joinedDids } = useJoinedCollaborators(dids, project.projectId, ownerDid)
  if (!byline && joinedDids.length === 0) return null

  return (
    <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
      {byline && (
        <>
          by <ProfileLink did={ownerDid} />
        </>
      )}
      {joinedDids.length > 0 && (
        <>
          {byline ? ' with ' : 'with '}
          {joinedDids.map((did, index) => (
            <Fragment key={did}>
              {index > 0 && ', '}
              <ProfileLink did={did} />
            </Fragment>
          ))}
        </>
      )}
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
