import type { DidString } from '@atproto/lex'
import { useNavigate } from '@tanstack/react-router'
import { mergeEditCounts, type EditComparison } from '../../collaboration/edit-counts.ts'
import { useKeepMine, useTakeChanges } from '../../collaboration/review/useReviewActions.ts'
import { Button } from '../../components/ui/Button.tsx'
import { ErrorMessage } from '../../components/ui/ErrorMessage.tsx'
import { editErrorMessage, type ProjectContent } from '../project-page/useProject.ts'

type ReviewActionsProps = {
  myDid: DidString
  myHandle: string
  myRkey: string
  mine: ProjectContent
  theirDid: DidString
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
        <ErrorMessage className="mb-4">
          {editErrorMessage(error, "Couldn't save your project. Check your connection and try again.")}
        </ErrorMessage>
      )}

      <div className="flex flex-wrap gap-3">
        <Button variant="primary" onClick={takeTheirs} disabled={busy}>
          {comparison === 'diverged' ? 'Take theirs' : 'Take their changes'}
        </Button>
        {comparison === 'diverged' && (
          <Button
            variant="secondary"
            onClick={() => keepMine.mutate(mergedEdits, { onSuccess: backToProject })}
            disabled={busy}
          >
            Keep mine
          </Button>
        )}
        {/* writes nothing */}
        <Button variant="secondary" onClick={backToProject} disabled={busy}>
          Not now
        </Button>
      </div>
    </div>
  )
}
