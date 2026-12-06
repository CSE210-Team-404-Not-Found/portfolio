import type { DidString } from '@atproto/lex'
import { useRouter } from '@tanstack/react-router'
import type { Collaborator } from '../../../lexicons/com/at-folio/project.ts'
import { useSaveCollaborators } from '../../../collaboration/useCollaborators.ts'
import { ErrorMessage } from '../../../components/ui/ErrorMessage.tsx'
import { editErrorMessage } from '../useProject.ts'
import { AddCollaborator } from './AddCollaborator.tsx'
import { CollaboratorRow } from './CollaboratorRow.tsx'

type CollaboratorsSectionProps = {
  // the signed in user, whose copy of the project this is
  myDid: DidString
  rkey: string
  projectId?: string
  collaborators: Collaborator[]
}

// shown under your own project: who you collaborate with, and whether they've joined yet
export function CollaboratorsSection({ myDid, rkey, projectId, collaborators }: CollaboratorsSectionProps) {
  const save = useSaveCollaborators(myDid, rkey)
  const router = useRouter()
  // the same link works for everyone you invite, since it points at your copy
  const invitePath = router.buildLocation({ to: '/invite/$did/$rkey', params: { did: myDid, rkey } }).href
  const inviteUrl = new URL(invitePath, window.location.origin).href

  function add(did: DidString) {
    const invite = {
      did,
      invitedAt: new Date().toISOString() as Collaborator['invitedAt'],
    }
    save.mutate([...collaborators, invite])
  }

  function remove(did: DidString) {
    save.mutate(collaborators.filter((collaborator) => collaborator.did !== did))
  }

  return (
    <section
      aria-labelledby="collaborators-heading"
      className="mt-12 border-t border-neutral-200 pt-8 dark:border-neutral-800"
    >
      <h2 id="collaborators-heading" className="text-xl font-semibold">
        Collaborators
      </h2>

      {collaborators.length === 0 ? (
        <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">No collaborators yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-neutral-200 dark:divide-neutral-800">
          {collaborators.map((collaborator) => (
            <CollaboratorRow
              key={collaborator.did}
              collaborator={collaborator}
              myDid={myDid}
              projectId={projectId}
              inviteUrl={inviteUrl}
              saving={save.isPending}
              onRemove={() => remove(collaborator.did)}
            />
          ))}
        </ul>
      )}

      <AddCollaborator
        // you can't add yourself or someone already on the list
        hiddenDids={[myDid, ...collaborators.map((collaborator) => collaborator.did)]}
        saving={save.isPending}
        onAdd={add}
      />

      {save.error && (
        <ErrorMessage className="mt-4">
          {editErrorMessage(save.error, "Couldn't update your collaborators. Check your connection and try again.")}
        </ErrorMessage>
      )}
    </section>
  )
}
