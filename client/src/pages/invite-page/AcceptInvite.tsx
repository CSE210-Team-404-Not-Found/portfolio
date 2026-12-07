import type { DidString } from '@atproto/lex'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { useAcceptInvite } from '../../collaboration/useAcceptInvite.ts'
import { useJoinedCollaborators } from '../../collaboration/useCollaborators.ts'
import { Button } from '../../components/ui/Button.tsx'
import { ErrorMessage } from '../../components/ui/ErrorMessage.tsx'
import { LoadingStatus } from '../../components/ui/LoadingStatus.tsx'
import type { Collaborator } from '../../lexicons/com/at-folio/project.ts'
import { ProjectView } from '../project-page/ProjectPage.tsx'
import { editErrorMessage, type ProjectContent } from '../project-page/useProject.ts'
import { CollaboratorCheckbox } from './CollaboratorCheckbox.tsx'

type AcceptInviteProps = {
  inviterDid: DidString
  rkey: string
  // the inviter's copy of the project
  project: ProjectContent
  // the signed in user, who was invited
  myDid: DidString
  myHandle: string
}

// a preview of the project, who you'll collaborate with, and the accept button
export function AcceptInvite({ inviterDid, rkey, project, myDid, myHandle }: AcceptInviteProps) {
  // you also get the inviter's collaborators, but only the ones who have joined
  const othersOnTheirList = project.collaborators
    .map((collaborator) => collaborator.did)
    .filter((did) => did !== myDid)
  const joined = useJoinedCollaborators(othersOnTheirList, project.projectId, inviterDid)
  // everyone starts ticked, so keep track of who was unticked
  const [unticked, setUnticked] = useState<DidString[]>([])
  const { accept, progress } = useAcceptInvite(inviterDid, rkey, myDid)
  const navigate = useNavigate()

  function setTicked(did: DidString, ticked: boolean) {
    setUnticked((current) => (ticked ? current.filter((other) => other !== did) : [...current, did]))
  }

  function handleAccept() {
    const invitedAt = new Date().toISOString() as Collaborator['invitedAt']
    const dids = [inviterDid, ...joined.joinedDids.filter((did) => !unticked.includes(did))]
    const collaborators = dids.map((did) => ({ did, invitedAt }))
    accept.mutate(collaborators, {
      // open your new copy
      onSuccess: (pid) => void navigate({ to: '/profile/$handle/project/$pid', params: { handle: myHandle, pid } }),
    })
  }

  return (
    <>
      <ProjectView ownerDid={inviterDid} project={project} />

      <section
        aria-labelledby="accept-heading"
        className="mt-12 border-t border-neutral-200 pt-8 dark:border-neutral-800"
      >
        <h2 id="accept-heading" className="text-xl font-semibold">
          You'll collaborate with
        </h2>
        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
          Accepting puts your own copy of this project on your profile. You'll get changes from the people ticked here.
        </p>

        <ul className="mt-2">
          <CollaboratorCheckbox did={inviterDid} checked disabled note="invited you" onChange={() => {}} />
          {joined.joinedDids.map((did) => (
            <CollaboratorCheckbox
              key={did}
              did={did}
              checked={!unticked.includes(did)}
              onChange={(ticked) => setTicked(did, ticked)}
            />
          ))}
        </ul>
        {joined.isPending && <LoadingStatus className="text-sm">Checking who else has joined…</LoadingStatus>}

        {accept.isPending && progress && (
          <label className="mt-6 block text-sm">
            Copying files: {progress.done} of {progress.total}
            <progress value={progress.done} max={progress.total} className="mt-1 block w-full" />
          </label>
        )}

        {accept.error && (
          <ErrorMessage className="mt-4">
            {editErrorMessage(accept.error, "Couldn't copy the project. Check your connection and try again.")}
          </ErrorMessage>
        )}

        <div className="mt-6 flex gap-3">
          <Button variant="primary" onClick={handleAccept} disabled={joined.isPending || accept.isPending}>
            {accept.isPending ? 'Accepting…' : 'Accept'}
          </Button>
          {/* declining writes nothing, the inviter keeps seeing you as pending until they remove you */}
          <Button variant="secondary" onClick={() => void navigate({ to: '/' })} disabled={accept.isPending}>
            Decline
          </Button>
        </div>
      </section>
    </>
  )
}
