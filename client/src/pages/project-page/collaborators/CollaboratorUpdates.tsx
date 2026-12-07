import type { DidString } from '@atproto/lex'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useCollaboratorUpdates, type CollaboratorUpdate } from '../../../collaboration/useCollaborators.ts'
import { buttonClass } from '../../../components/ui/button-class.ts'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { useHandleLabel } from '../../../profile/useHandleLabel.ts'
import type { ProjectContent } from '../../../projects/useProject.ts'

type CollaboratorUpdatesProps = {
  myDid: DidString
  // your handle and this project's rkey, for the review links
  handle: string
  rkey: string
  project: ProjectContent
}

// pops up on your own project when collaborators have changes you don't have yet
// closing it hides it until the page is reloaded
export function CollaboratorUpdates({ myDid, handle, rkey, project }: CollaboratorUpdatesProps) {
  const updates = useCollaboratorUpdates(myDid, project.edits, project.collaborators, project.projectId)
  const [closed, setClosed] = useState(false)
  if (closed || updates.length === 0) return null

  return (
    <Dialog title="Collaborators made changes" onClose={() => setClosed(true)}>
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        These collaborators have changes your copy doesn't have yet.
      </p>
      <ul className="mt-3 divide-y divide-neutral-200 dark:divide-neutral-800">
        {updates.map((update, index) => (
          <UpdateRow key={update.did} update={update} handle={handle} rkey={rkey} first={index === 0} />
        ))}
      </ul>
    </Dialog>
  )
}

type UpdateRowProps = {
  update: CollaboratorUpdate
  handle: string
  rkey: string
  // the dialog starts with the first review link focused rather than its close button
  first: boolean
}

function UpdateRow({ update, handle, rkey, first }: UpdateRowProps) {
  const name = useHandleLabel(update.did)
  return (
    <li className="flex items-center justify-between gap-4 py-2">
      <div className="min-w-0">
        <p className="truncate font-medium">{name}</p>
        {/* you also have changes they don't, so taking theirs would lose yours */}
        {update.comparison === 'diverged' && (
          <p className="text-sm text-amber-700 dark:text-amber-400">You both made changes</p>
        )}
      </div>
      <Link
        to="/profile/$handle/project/$rkey/review/$did"
        params={{ handle, rkey, did: update.did }}
        aria-label={`Review ${name}'s changes`}
        data-dialog-autofocus={first ? '' : undefined}
        className={buttonClass('secondary', 'sm', 'shrink-0')}
      >
        Review
      </Link>
    </li>
  )
}
