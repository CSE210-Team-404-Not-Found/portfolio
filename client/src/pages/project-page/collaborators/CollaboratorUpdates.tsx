import { useState } from 'react'
import { useCollaboratorUpdates, type CollaboratorUpdate } from '../../../collaboration/useCollaborators.ts'
import { useProfile } from '../../../profile/useProfile.ts'
import { EditorDialog } from '../editor/EditorDialog.tsx'
import type { ProjectContent } from '../useProject.ts'

// pops up on your own project when collaborators have changes you don't have yet
// closing it hides it until the page is reloaded
export function CollaboratorUpdates({ myDid, project }: { myDid: string; project: ProjectContent }) {
  const updates = useCollaboratorUpdates(myDid, project.edits, project.collaborators, project.projectId)
  const [closed, setClosed] = useState(false)
  if (closed || updates.length === 0) return null

  return (
    <EditorDialog title="Collaborators made changes" onClose={() => setClosed(true)}>
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        These collaborators have changes your copy doesn't have yet.
      </p>
      <ul className="mt-3 divide-y divide-neutral-200 dark:divide-neutral-800">
        {updates.map((update) => (
          <UpdateRow key={update.did} update={update} />
        ))}
      </ul>
    </EditorDialog>
  )
}

function UpdateRow({ update }: { update: CollaboratorUpdate }) {
  const handle = useProfile(update.did).data?.handle
  return (
    <li className="py-2">
      <p className="font-medium">{handle ? `@${handle}` : update.did}</p>
      {/* you also have changes they don't, so taking theirs would lose yours */}
      {update.comparison === 'diverged' && (
        <p className="text-sm text-amber-700 dark:text-amber-400">You both made changes</p>
      )}
    </li>
  )
}
