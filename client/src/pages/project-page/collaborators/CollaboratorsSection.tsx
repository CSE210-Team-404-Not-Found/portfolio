import type { DidString } from '@atproto/lex'
import { useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import type { Collaborator, Group } from '../../../lexicons/com/at-folio/project.ts'
import { useSaveCollaborators } from '../../../collaboration/useCollaborators.ts'
import { usePickUpGroupMembers } from '../../../collaboration/usePickUpGroupMembers.ts'
import { Button } from '../../../components/ui/Button.tsx'
import { ErrorMessage } from '../../../components/ui/ErrorMessage.tsx'
import { editErrorMessage } from '../../../projects/useProject.ts'
import { AddCollaborator } from './AddCollaborator.tsx'
import { CollaboratorRow } from './CollaboratorRow.tsx'
import { InviteGroup } from './InviteGroup.tsx'

type CollaboratorsSectionProps = {
  // the signed in user, whose copy of the project this is
  myDid: DidString
  rkey: string
  projectId?: string
  collaborators: Collaborator[]
  // the group invite you joined through, while it's open
  group?: Group
}

// shown under your own project: who you collaborate with, and whether they've joined yet
export function CollaboratorsSection({ myDid, rkey, projectId, collaborators, group }: CollaboratorsSectionProps) {
  const save = useSaveCollaborators(myDid, rkey)
  usePickUpGroupMembers(myDid, rkey, projectId, collaborators, group)
  const [invitingGroup, setInvitingGroup] = useState(false)
  const router = useRouter()
  // the same link works for everyone you invite, since it points at your copy
  const invitePath = router.buildLocation({ to: '/invite/$did/$rkey', params: { did: myDid, rkey } }).href
  const inviteUrl = new URL(invitePath, window.location.origin).href

  function add(dids: DidString[], onSaved?: () => void) {
    const invitedAt = new Date().toISOString() as Collaborator['invitedAt']
    const invites = dids.map((did) => ({ did, invitedAt }))
    save.mutate({ collaborators: [...collaborators, ...invites], group }, { onSuccess: onSaved })
  }

  function remove(did: DidString) {
    // skipped too, so your group doesn't add them back
    const skipped = [...(group?.skipped ?? []), did]
    save.mutate({
      collaborators: collaborators.filter((collaborator) => collaborator.did !== did),
      group: group && { ...group, skipped },
    })
  }

  return (
    <section
      aria-labelledby="collaborators-heading"
      className="border-t border-neutral-200 pt-8 dark:border-neutral-800"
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
        label="Add a collaborator"
        // you can't add yourself or someone already on the list
        hiddenDids={[myDid, ...collaborators.map((collaborator) => collaborator.did)]}
        saving={save.isPending}
        onAdd={(did) => add([did])}
      />

      <Button variant="secondary" size="sm" className="mt-4" onClick={() => setInvitingGroup(true)}>
        Invite a group
      </Button>
      {invitingGroup && (
        <InviteGroup
          myDid={myDid}
          rkey={rkey}
          hiddenDids={[myDid, ...collaborators.map((collaborator) => collaborator.did)]}
          saving={save.isPending}
          error={save.error ? editErrorMessage(save.error, "Couldn't add them to your collaborators.") : undefined}
          onCreate={add}
          onClose={() => setInvitingGroup(false)}
        />
      )}

      {save.error && (
        <ErrorMessage className="mt-4">
          {editErrorMessage(save.error, "Couldn't update your collaborators.")}
        </ErrorMessage>
      )}
    </section>
  )
}
