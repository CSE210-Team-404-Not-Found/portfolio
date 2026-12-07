import type { DidString } from '@atproto/lex'
import { useProfile } from '../../profile/useProfile.ts'

type CollaboratorCheckboxProps = {
  did: DidString
  checked: boolean
  onChange: (checked: boolean) => void
  // for the inviter, who is always on the list
  disabled?: boolean
  note?: string
}

// one person you'll collaborate with, shown by handle once it has loaded
export function CollaboratorCheckbox({ did, checked, onChange, disabled, note }: CollaboratorCheckboxProps) {
  const profile = useProfile(did)
  const name = profile.data?.handle ? `@${profile.data.handle}` : did

  return (
    <li>
      <label className="flex items-center gap-3 py-2">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
          className="size-4"
        />
        <span className="font-medium">{name}</span>
        {note && <span className="text-sm text-neutral-600 dark:text-neutral-400">{note}</span>}
      </label>
    </li>
  )
}
