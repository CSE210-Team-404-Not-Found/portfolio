import { useState, type FormEvent } from 'react'
import type { ProfileLink } from '../../profile/usePortfolioProfile.ts'

// what the form lets you change
export type ProfileFields = {
  fullName: string
  jobTitle: string
  headline: string
  tagline: string
  availability: string
  description: string
  location: string
  openTo: string
  email: string
  links: ProfileLink[]
  workSubtitle: string
}

type TextKey = Exclude<keyof ProfileFields, 'links'>

type EditProfileFormProps = {
  initial: ProfileFields
  saving: boolean
  failed: boolean
  onSave: (fields: ProfileFields) => void
  onCancel: () => void
}

const inputClass =
  'mt-1 w-full rounded-lg border border-neutral-300 bg-transparent px-3 py-2 dark:border-neutral-700'
const secondaryButtonClass =
  'rounded-lg border border-neutral-300 px-4 py-2 text-sm hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800'

const MAX_LINKS = 6

// shows up in place of the hero when you click Edit profile on your own page
// name, job title and intro use the limits in Max's profile lexicon
// the rest aren't in it yet so the limits are made up for now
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

  // one text box, the label and the field always go together
  function textField(key: TextKey, label: string, maxLength: number, placeholder?: string) {
    return (
      <label className="block">
        <span className="text-sm font-medium">{label}</span>
        <input
          type={key === 'email' ? 'email' : 'text'}
          required={key === 'fullName'}
          maxLength={maxLength}
          placeholder={placeholder}
          value={fields[key]}
          onChange={(e) => setFields({ ...fields, [key]: e.target.value })}
          className={inputClass}
        />
      </label>
    )
  }

  function setLink(index: number, link: ProfileLink) {
    setFields({ ...fields, links: fields.links.map((l, i) => (i === index ? link : l)) })
  }

  return (
    <form onSubmit={handleSubmit} aria-label="Edit profile" className="max-w-xl space-y-5 py-12">
      {textField('fullName', 'Full name', 64)}
      {textField('jobTitle', 'Job title', 128, 'Software engineer')}
      {textField('headline', 'Headline', 100, 'Curiosity, in many forms.')}
      {textField('tagline', 'Tagline', 100)}
      {textField('availability', 'Availability', 64, 'Open for work')}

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

      {textField('location', 'Based in', 64, 'San Diego')}
      {textField('openTo', 'Open to', 128, 'internships and collaborations')}
      {textField('email', 'Email', 254)}

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Links</legend>
        {fields.links.map((link, i) => (
          <div key={i} className="flex gap-2">
            <input
              aria-label={`Link ${i + 1} name`}
              placeholder="LinkedIn"
              maxLength={32}
              value={link.label}
              onChange={(e) => setLink(i, { ...link, label: e.target.value })}
              className={`${inputClass} w-1/3`}
            />
            <input
              type="url"
              aria-label={`Link ${i + 1} url`}
              placeholder="https://"
              maxLength={512}
              value={link.url}
              onChange={(e) => setLink(i, { ...link, url: e.target.value })}
              className={inputClass}
            />
            <button
              type="button"
              aria-label={`Remove link ${i + 1}`}
              onClick={() =>
                setFields({ ...fields, links: fields.links.filter((_, j) => j !== i) })
              }
              className="mt-1 px-2 text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100"
            >
              ✕
            </button>
          </div>
        ))}
        {fields.links.length < MAX_LINKS && (
          <button
            type="button"
            onClick={() =>
              setFields({ ...fields, links: [...fields.links, { label: '', url: '' }] })
            }
            className={secondaryButtonClass}
          >
            Add link
          </button>
        )}
      </fieldset>

      {textField(
        'workSubtitle',
        'Selected work subtitle',
        128,
        "A few things I've put into the world.",
      )}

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
        <button type="button" onClick={onCancel} className={secondaryButtonClass}>
          Cancel
        </button>
      </div>
    </form>
  )
}
