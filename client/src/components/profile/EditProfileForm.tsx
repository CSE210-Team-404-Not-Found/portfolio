import { useState, type FormEvent } from 'react'

// what the form lets you change
export type ProfileFields = {
  fullName: string
  jobTitle: string
  description: string
}

type EditProfileFormProps = {
  initial: ProfileFields
  saving: boolean
  failed: boolean
  onSave: (fields: ProfileFields) => void
  onCancel: () => void
}

const inputClass =
  'mt-1 w-full rounded-lg border border-neutral-300 bg-transparent px-3 py-2 dark:border-neutral-700'

// shows up in place of the hero when you click Edit profile on your own page
// the limits are the same as Max's profile lexicon
export function EditProfileForm({
  initial,
  saving,
  failed,
  onSave,
  onCancel,
}: EditProfileFormProps) {
  const [fields, setFields] = useState(initial)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    onSave(fields)
  }

  return (
    <form onSubmit={handleSubmit} aria-label="Edit profile" className="max-w-xl space-y-5 py-12">
      <label className="block">
        <span className="text-sm font-medium">Full name</span>
        <input
          required
          maxLength={64}
          value={fields.fullName}
          onChange={(e) => setFields({ ...fields, fullName: e.target.value })}
          className={inputClass}
        />
      </label>

      <label className="block">
        <span className="text-sm font-medium">Job title</span>
        <input
          maxLength={128}
          value={fields.jobTitle}
          onChange={(e) => setFields({ ...fields, jobTitle: e.target.value })}
          className={inputClass}
        />
      </label>

      <label className="block">
        <span className="text-sm font-medium">Intro</span>
        <textarea
          rows={5}
          maxLength={5000}
          value={fields.description}
          onChange={(e) => setFields({ ...fields, description: e.target.value })}
          className={inputClass}
        />
      </label>

      {failed && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          Couldn't save your profile. If you signed in before editing was added sign out and back
          in.
        </p>
      )}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900"
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-neutral-300 px-4 py-2 text-sm hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          Cancel
        </button>
      </div>
    </form>
  )
}
