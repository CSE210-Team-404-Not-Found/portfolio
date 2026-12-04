import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { useAcceptInvite } from '../../collaboration/useAcceptInvite.ts'
import { useJoinedCollaborators } from '../../collaboration/useCollaborators.ts'
import type { Collaborator } from '../../lexicons/com/at-folio/project.ts'
import { ProjectView } from '../project-page/ProjectPage.tsx'
import { editErrorMessage, type ProjectContent } from '../project-page/useProject.ts'
import { CollaboratorCheckbox } from './CollaboratorCheckbox.tsx'

type AcceptInviteProps = {
  inviterDid: string
  rkey: string
  // the inviter's copy of the project
  project: ProjectContent
  // the signed in user, who was invited
  myDid: string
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
  const [unticked, setUnticked] = useState<string[]>([])
  const { accept, progress } = useAcceptInvite(inviterDid, rkey, myDid)
  const navigate = useNavigate()

  function setTicked(did: string, ticked: boolean) {
    setUnticked((current) => (ticked ? current.filter((other) => other !== did) : [...current, did]))
  }

  function handleAccept() {
    const invitedAt = new Date().toISOString() as Collaborator['invitedAt']
    const dids = [inviterDid, ...joined.joinedDids.filter((did) => !unticked.includes(did))]
    const collaborators = dids.map((did) => ({ did: did as Collaborator['did'], invitedAt }))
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
        {joined.isPending && (
          <p role="status" className="text-sm text-neutral-600 dark:text-neutral-400">
            Checking who else has joined…
          </p>
        )}

        {accept.isPending && progress && (
          <label className="mt-6 block text-sm">
            Copying files: {progress.done} of {progress.total}
            <progress value={progress.done} max={progress.total} className="mt-1 block w-full" />
          </label>
        )}

        {accept.error && (
          <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">
            {editErrorMessage(accept.error, "Couldn't copy the project. Check your connection and try again.")}
          </p>
        )}

        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={handleAccept}
            disabled={joined.isPending || accept.isPending}
            className="rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900"
          >
            {accept.isPending ? 'Accepting…' : 'Accept'}
          </button>
          {/* declining writes nothing, the inviter keeps seeing you as pending until they remove you */}
          <button
            type="button"
            onClick={() => void navigate({ to: '/' })}
            disabled={accept.isPending}
            className="rounded-lg border border-neutral-300 px-4 py-2 text-sm hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-700 dark:hover:bg-neutral-800"
          >
            Decline
          </button>
        </div>
      </section>
    </>
  )
}
