import type { DidString } from '@atproto/lex'
import { useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { groupInviteSearch } from '../../../collaboration/group-invite.ts'
import { Button } from '../../../components/ui/Button.tsx'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { ErrorMessage } from '../../../components/ui/ErrorMessage.tsx'
import { useHandleLabel } from '../../../profile/useHandleLabel.ts'
import { AddCollaborator } from './AddCollaborator.tsx'

type InviteGroupProps = {
  // the signed in user, whose copy the link points at
  myDid: DidString
  rkey: string
  // people who can't be picked: you, and everyone already on your list
  hiddenDids: DidString[]
  saving: boolean
  error?: string
  // adds the members to your list, so the link works for them
  onCreate: (members: DidString[], onSaved: () => void) => void
  onClose: () => void
}

// pick several people, then get one link that connects everyone who joins through it
export function InviteGroup({ myDid, rkey, hiddenDids, saving, error, onCreate, onClose }: InviteGroupProps) {
  const [members, setMembers] = useState<DidString[]>([])
  const [link, setLink] = useState<string>()
  const [copied, setCopied] = useState(false)
  const router = useRouter()

  function create() {
    const search = groupInviteSearch(members, new Date())
    const path = router.buildLocation({ to: '/invite/$did/$rkey', params: { did: myDid, rkey }, search }).href
    onCreate(members, () => setLink(new URL(path, window.location.origin).href))
  }

  return (
    <Dialog title="Invite a group" onClose={onClose}>
      {link ? (
        <>
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            Send this link to everyone in the group. Everyone who joins through it gets connected with each
            other. It works for 30 days.
          </p>
          <p className="mt-3 rounded-lg border border-neutral-200 p-3 text-sm break-all dark:border-neutral-800">
            {link}
          </p>
          <div className="mt-4 flex gap-3">
            <Button
              variant="primary"
              onClick={() => void navigator.clipboard.writeText(link).then(() => setCopied(true))}
            >
              {copied ? 'Copied' : 'Copy link'}
            </Button>
            <Button variant="secondary" onClick={onClose}>
              Done
            </Button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            Everyone who joins through this invite gets connected with each other. It can't be changed later.
          </p>
          {members.length > 0 && (
            <ul className="mt-2 divide-y divide-neutral-200 dark:divide-neutral-800">
              {members.map((did) => (
                <PickedMember
                  key={did}
                  did={did}
                  onRemove={() => setMembers((current) => current.filter((other) => other !== did))}
                />
              ))}
            </ul>
          )}
          <AddCollaborator
            label="Add someone"
            hiddenDids={[...hiddenDids, ...members]}
            saving={saving}
            onAdd={(did) => setMembers((current) => [...current, did])}
          />
          {error && <ErrorMessage className="mt-4">{error}</ErrorMessage>}
          <Button variant="primary" className="mt-6" onClick={create} disabled={members.length === 0 || saving}>
            {saving ? 'Creating…' : 'Create invite link'}
          </Button>
        </>
      )}
    </Dialog>
  )
}

// someone picked for the group, by handle once it has loaded
function PickedMember({ did, onRemove }: { did: DidString; onRemove: () => void }) {
  const name = useHandleLabel(did)
  return (
    <li className="flex items-center justify-between gap-4 py-2">
      <span className="truncate font-medium">{name}</span>
      <Button variant="secondary" size="sm" onClick={onRemove} aria-label={`Remove ${name}`}>
        Remove
      </Button>
    </li>
  )
}
