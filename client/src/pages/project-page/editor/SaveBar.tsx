import { Button } from '../../../components/ui/Button.tsx'
import { ErrorMessage } from '../../../components/ui/ErrorMessage.tsx'

type SaveBarProps = {
  // whether the project is already saved, for the button's label
  existing: boolean
  saving: boolean
  // true while media is still being added, saving waits for it
  busy: boolean
  error?: string
  onCancel: () => void
  // only for projects that already exist
  onDelete?: () => void
}

/** Stays at the bottom of the screen while editing. The save button submits the form it sits in. */
export function SaveBar({ existing, saving, busy, error, onCancel, onDelete }: SaveBarProps) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-10 border-t border-neutral-200 bg-canvas/95 px-4 py-3 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/95">
      {error && <ErrorMessage className="mb-2">{error}</ErrorMessage>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" disabled={saving || busy}>
          {saving ? 'Saving…' : existing ? 'Save changes' : 'Create project'}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <p className="text-xs text-neutral-500">
          Saves to your public AT Protocol account. Images 1 MB each (up to 5), audio and 3D
          files 10 MB each.
        </p>
        {onDelete && (
          <Button
            variant="danger"
            className="ml-auto"
            disabled={saving || busy}
            onClick={() => {
              if (window.confirm('Delete this project? This can’t be undone.')) onDelete()
            }}
          >
            Delete project
          </Button>
        )}
      </div>
    </div>
  )
}
