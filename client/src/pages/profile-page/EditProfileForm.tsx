import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button.tsx'
import { ErrorMessage } from '../../components/ui/ErrorMessage.tsx'
import { Input, TextAreaField, TextField } from '../../components/ui/TextField.tsx'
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
      <TextField
        label={label}
        type={key === 'email' ? 'email' : 'text'}
        required={key === 'fullName'}
        maxLength={maxLength}
        placeholder={placeholder}
        value={fields[key]}
        onChange={(e) => setFields({ ...fields, [key]: e.target.value })}
      />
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

      <TextAreaField
        label="Intro"
        rows={5}
        maxLength={5000}
        value={fields.description}
        onChange={(e) => setFields({ ...fields, description: e.target.value })}
      />

      {textField('location', 'Based in', 64, 'San Diego')}
      {textField('openTo', 'Open to', 128, 'internships and collaborations')}
      {textField('email', 'Email', 254)}

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Links</legend>
        {fields.links.map((link, i) => (
          <div key={i} className="flex gap-2">
            <Input
              aria-label={`Link ${i + 1} name`}
              placeholder="LinkedIn"
              maxLength={32}
              value={link.label}
              onChange={(e) => setLink(i, { ...link, label: e.target.value })}
              className="w-1/3"
            />
            <Input
              type="url"
              aria-label={`Link ${i + 1} url`}
              placeholder="https://"
              maxLength={512}
              value={link.url}
              onChange={(e) => setLink(i, { ...link, url: e.target.value })}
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
          <Button
            variant="secondary"
            onClick={() => setFields({ ...fields, links: [...fields.links, { label: '', url: '' }] })}
          >
            Add link
          </Button>
        )}
      </fieldset>

      {textField(
        'workSubtitle',
        'Selected work subtitle',
        128,
        "A few things I've put into the world.",
      )}

      {failed && (
        <ErrorMessage>
          Couldn't save your profile. If you signed in before editing was added sign out and back in.
        </ErrorMessage>
      )}

      <div className="flex gap-3">
        <Button type="submit" variant="primary" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
