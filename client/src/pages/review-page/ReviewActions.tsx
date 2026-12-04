import { useNavigate } from '@tanstack/react-router'
import { mergeEditCounts, type EditComparison } from '../../collaboration/edit-counts.ts'
import { useKeepMine, useTakeChanges } from '../../collaboration/review/useReviewActions.ts'
import { editErrorMessage, type ProjectContent } from '../project-page/useProject.ts'

const PRIMARY_BUTTON =
  'rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900'
const SECONDARY_BUTTON =
  'rounded-lg border border-neutral-300 px-4 py-2 text-sm hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-700 dark:hover:bg-neutral-800'

type ReviewActionsProps = {
  myDid: string
  myHandle: string
  myRkey: string
  mine: ProjectContent
  theirDid: string
  theirRkey: string
  theirs: ProjectContent
  comparison: Exclude<EditComparison, 'up-to-date'>
}

// behind: take their changes or not
// diverged (you both made changes): take theirs or keep yours, both saving the merged edit counts
export function ReviewActions(props: ReviewActionsProps) {
  const { myDid, myHandle, myRkey, mine, theirDid, theirRkey, theirs, comparison } = props
  const { take, progress } = useTakeChanges(myDid, myRkey, theirDid, theirRkey)
  const keepMine = useKeepMine(myDid, myRkey)
  const navigate = useNavigate()
  const busy = take.isPending || keepMine.isPending
  // newer than both versions, so everyone else is offered the result as a plain update
  const mergedEdits = mergeEditCounts(mine.edits, theirs.edits)

  function backToProject() {
    void navigate({ to: '/profile/$handle/project/$pid', params: { handle: myHandle, pid: myRkey } })
  }

  function takeTheirs() {
    const edits = comparison === 'diverged' ? mergedEdits : undefined
    take.mutate({ collaborators: mine.collaborators, edits }, { onSuccess: backToProject })
  }

  const error = take.error ?? keepMine.error

  return (
    <div className="mt-10 border-t border-neutral-200 pt-6 dark:border-neutral-800">
      {comparison === 'diverged' && (
        <p className="mb-4 text-sm text-amber-700 dark:text-amber-400">
          You both made changes. Pick one version to keep. The other version's changes will be lost.
        </p>
      )}

      {take.isPending && progress && (
        <label className="mb-4 block text-sm">
          Copying files: {progress.done} of {progress.total}
          <progress value={progress.done} max={progress.total} className="mt-1 block w-full" />
        </label>
      )}

      {error && (
        <p role="alert" className="mb-4 text-sm text-red-600 dark:text-red-400">
          {editErrorMessage(error, "Couldn't save your project. Check your connection and try again.")}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={takeTheirs} disabled={busy} className={PRIMARY_BUTTON}>
          {comparison === 'diverged' ? 'Take theirs' : 'Take their changes'}
        </button>
        {comparison === 'diverged' && (
          <button
            type="button"
            onClick={() => keepMine.mutate(mergedEdits, { onSuccess: backToProject })}
            disabled={busy}
            className={SECONDARY_BUTTON}
          >
            Keep mine
          </button>
        )}
        {/* writes nothing */}
        <button type="button" onClick={backToProject} disabled={busy} className={SECONDARY_BUTTON}>
          Not now
        </button>
      </div>
    </div>
  )
}
