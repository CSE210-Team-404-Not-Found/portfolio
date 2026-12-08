import type { DidString } from '@atproto/lex'
import { useState } from 'react'
import { useAccountSearch } from '../../../collaboration/useAccountSearch.ts'
import { ErrorMessage } from '../../../components/ui/ErrorMessage.tsx'
import { TextField } from '../../../components/ui/TextField.tsx'

type AddCollaboratorProps = {
  label: string
  // people who shouldn't show up in the results
  hiddenDids: DidString[]
  // turns off adding while the list is being saved
  saving: boolean
  onAdd: (did: DidString) => void
}

// a search box: type part of someone's name or handle, then pick them
export function AddCollaborator({ label, hiddenDids, saving, onAdd }: AddCollaboratorProps) {
  const [text, setText] = useState('')
  const search = useAccountSearch(text)
  const results = (search.data ?? []).filter((account) => !hiddenDids.includes(account.did))

  return (
    <div className="mt-6">
      <TextField
        label={label}
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Search by name or handle"
      />

      {search.isError && <ErrorMessage className="mt-2">Couldn't search. Try again.</ErrorMessage>}

      {results.length > 0 && (
        <ul className="mt-2 rounded-lg border border-neutral-200 dark:border-neutral-800">
          {results.map((account) => (
            <li key={account.did}>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  onAdd(account.did)
                  setText('')
                }}
                className="w-full px-3 py-2 text-left hover:bg-neutral-100 disabled:opacity-50 dark:hover:bg-neutral-800"
              >
                <span className="font-medium">{account.displayName || account.handle}</span>{' '}
                <span className="text-sm text-neutral-600 dark:text-neutral-400">@{account.handle}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
