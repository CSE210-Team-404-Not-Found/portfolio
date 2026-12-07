import { Link, useParams } from '@tanstack/react-router'
import { useAuth } from '../../auth/auth-context.ts'
import { getCollaborationStatus } from '../../collaboration/collaboration-status.ts'
import { compareEditCounts } from '../../collaboration/edit-counts.ts'
import { diffVersions } from '../../collaboration/review/version-diff.ts'
import { useProjectCopy } from '../../collaboration/useCollaborators.ts'
import { LoadingStatus } from '../../components/ui/LoadingStatus.tsx'
import { PageMessage } from '../../components/ui/PageMessage.tsx'
import { PageShell } from '../../components/ui/PageShell.tsx'
import { useDocumentTitle } from '../../components/useDocumentTitle.ts'
import { useHandleLabel } from '../../profile/useHandleLabel.ts'
import { useProfile } from '../../profile/useProfile.ts'
import { useProject } from '../../projects/useProject.ts'
import { ReviewActions } from './ReviewActions.tsx'
import { VersionDiffView } from './VersionDiffView.tsx'

// /profile/:handle/project/:rkey/review/:did
// compares your copy (:rkey) with a collaborator's copy (:did) and lets you take their changes
export function ReviewPage() {
  const { handle, rkey: myRkey, did: theirDid } = useParams({ from: '/profile/$handle/project/$rkey/review/$did' })
  const auth = useAuth()
  const profile = useProfile(handle)
  const myDid = profile.data?.did
  const mine = useProject(myDid, myRkey)
  // their copy is found by the shared projectId, then loaded like any project
  const theirCopy = useProjectCopy(theirDid, mine.data?.projectId)
  const theirs = useProject(theirCopy.data ? theirDid : undefined, theirCopy.data?.rkey ?? '')
  const theirName = useHandleLabel(theirDid)
  useDocumentTitle(`Changes from ${theirName}`)
  const loading = <LoadingStatus>Loading changes…</LoadingStatus>

  function body() {
    if (auth.status === 'loading' || auth.status === 'redirecting' || profile.isPending) return loading
    if (auth.status !== 'signed-in' || auth.session.did !== myDid) {
      return <PageMessage title={`Sign in as @${handle} to review changes`}>Only you can update your copy of a project.</PageMessage>
    }
    if (profile.isError || mine.isError || theirCopy.isError || theirs.isError) {
      return <PageMessage title="Couldn't load the changes">Check your connection and try again.</PageMessage>
    }
    if (mine.data === null) return <PageMessage title="Project not found">This project doesn't exist anymore.</PageMessage>
    if (!mine.data || theirCopy.isPending) return loading

    // you list them and they list you back, the same rule as everywhere else
    const listed = mine.data.collaborators.some((collaborator) => collaborator.did === theirDid)
    const joined = getCollaborationStatus(theirCopy.data?.record ?? null, auth.session.did) === 'joined'
    if (!listed || !joined) {
      return <PageMessage title={`${theirName} isn't a collaborator on this project`}>Only collaborators who have joined can be reviewed.</PageMessage>
    }
    if (!theirs.data) return loading

    const comparison = compareEditCounts(mine.data.edits, theirs.data.edits)
    if (comparison === 'up-to-date') {
      return <PageMessage title="You're up to date">Your copy already has all of {theirName}'s changes.</PageMessage>
    }

    return (
      <>
        <h1 className="text-3xl font-semibold">Changes from {theirName}</h1>
        <p className="mt-2 text-neutral-600 dark:text-neutral-400">
          Removed words are <del className="bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200">struck through</del>
          , added words are{' '}
          <ins className="bg-green-100 text-green-900 no-underline dark:bg-green-950 dark:text-green-200">highlighted</ins>.
        </p>
        <VersionDiffView
          diff={diffVersions(mine.data, theirs.data)}
          myThumbnailUrl={mine.data.thumbnailUrl}
          theirThumbnailUrl={theirs.data.thumbnailUrl}
        />
        <ReviewActions
          myDid={auth.session.did}
          myHandle={handle}
          myRkey={myRkey}
          mine={mine.data}
          theirDid={theirDid}
          theirRkey={theirCopy.data!.rkey}
          theirs={theirs.data}
          comparison={comparison}
        />
      </>
    )
  }

  return (
    <PageShell className="max-w-3xl py-10">
      <Link
        to="/profile/$handle/project/$rkey"
        params={{ handle, rkey: myRkey }}
        className="text-sm underline-offset-4 hover:underline"
      >
        ← Back to the project
      </Link>
      <div className="mt-4">{body()}</div>
    </PageShell>
  )
}
