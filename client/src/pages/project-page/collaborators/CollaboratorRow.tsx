import type { DidString } from '@atproto/lex'
import { useState } from 'react'
import { isInviteOld } from '../../../collaboration/collaboration-status.ts'
import { Button } from '../../../components/ui/Button.tsx'
import { useCollaborationStatus } from '../../../collaboration/useCollaborators.ts'
import type { Collaborator } from '../../../lexicons/com/at-folio/project.ts'
import { useProfile } from '../../../profile/useProfile.ts'

type CollaboratorRowProps = {
  collaborator: Collaborator
  myDid: DidString
  projectId?: string
  // the link to send them, shown until they've joined
  inviteUrl: string
  // turns off Remove while the list is being saved
  saving: boolean
  onRemove: () => void
}

// one person on your collaborator list, with whether they've joined
export function CollaboratorRow({ collaborator, myDid, projectId, inviteUrl, saving, onRemove }: CollaboratorRowProps) {
  const [copied, setCopied] = useState(false)
  const profile = useProfile(collaborator.did)
  const status = useCollaborationStatus(collaborator.did, projectId, myDid)
  // the list only stores dids, so show their handle once it has loaded
  const name = profile.data?.handle ? `@${profile.data.handle}` : collaborator.did

  function statusText() {
    if (status.isError) return <span>Couldn't check if they've joined</span>
    if (status.data === 'joined') return <span>Joined</span>
    if (status.data === 'pending') {
      if (isInviteOld(collaborator.invitedAt, new Date())) {
        return <span className="font-medium text-amber-700 dark:text-amber-400">Pending for over a week</span>
      }
      return <span>Pending</span>
    }
    return <span>Checking…</span>
  }

  return (
    <li className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0">
        <p className="truncate font-medium">{name}</p>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">{statusText()}</p>
      </div>
      <div className="flex shrink-0 gap-2">
        {status.data === 'pending' && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void navigator.clipboard.writeText(inviteUrl).then(() => setCopied(true))}
          >
            {copied ? 'Copied' : 'Copy invite link'}
          </Button>
        )}
        <Button variant="secondary" size="sm" onClick={onRemove} disabled={saving} aria-label={`Remove ${name}`}>
          Remove
        </Button>
      </div>
    </li>
  )
}
