import { Link, useParams } from '@tanstack/react-router'
import { useAuth } from '../../auth/auth-context.ts'
import { useProjectCopy } from '../../collaboration/useCollaborators.ts'
import { LoadingStatus } from '../../components/ui/LoadingStatus.tsx'
import { PageMessage } from '../../components/ui/PageMessage.tsx'
import { PageShell } from '../../components/ui/PageShell.tsx'
import { useDocumentTitle } from '../../components/useDocumentTitle.ts'
import { useProfile } from '../../profile/useProfile.ts'
import { useProject } from '../../projects/useProject.ts'
import { AcceptInvite } from './AcceptInvite.tsx'

// /invite/:did/:rkey
// someone added as a collaborator opens this link to get their own copy of the project
// :did and :rkey point at the inviter's copy
export function InvitePage() {
  useDocumentTitle('Invitation')
  const { did: inviterDid, rkey } = useParams({ from: '/invite/$did/$rkey' })
  const auth = useAuth()
  const inviter = useProfile(inviterDid)
  const project = useProject(inviterDid, rkey)
  const myDid = auth.status === 'signed-in' ? auth.session.did : undefined
  // if you already have a copy, there's nothing to accept
  const myCopy = useProjectCopy(myDid, project.data?.projectId)
  const inviterName = inviter.data?.handle ? `@${inviter.data.handle}` : 'the person who invited you'

  function body() {
    if (auth.status === 'loading' || auth.status === 'redirecting') return <LoadingStatus>Loading…</LoadingStatus>
    if (auth.status === 'signed-out') {
      return (
        <PageMessage title="Sign in to accept this invite">
          {/* sign-in always comes back to the home page */}
          <Link to="/login" className="font-medium underline underline-offset-4">
            Sign in
          </Link>
          , then open this invite link again.
        </PageMessage>
      )
    }
    if (project.data === null) return <PageMessage title="Invite not found">This project doesn't exist anymore.</PageMessage>
    if (project.isError) return <PageMessage title="Couldn't load this invite">Check your connection and try again.</PageMessage>
    if (!project.data) return <LoadingStatus>Loading invite…</LoadingStatus>

    // the inviter has to list you, so a forwarded link doesn't work for anyone else
    const invited = project.data.collaborators.some((collaborator) => collaborator.did === auth.session.did)
    if (!invited || !project.data.projectId) {
      return (
        <PageMessage title="This invite isn't for you">
          Ask {inviterName} to add you as a collaborator, then open the link again.
        </PageMessage>
      )
    }

    if (myCopy.isError) return <PageMessage title="Couldn't load this invite">Check your connection and try again.</PageMessage>
    if (myCopy.isPending) return <LoadingStatus>Loading invite…</LoadingStatus>
    if (myCopy.data) {
      return (
        <PageMessage title="You've already joined this project">
          <Link
            to="/profile/$handle/project/$rkey"
            params={{ handle: auth.session.handle, rkey: myCopy.data.rkey }}
            className="font-medium underline underline-offset-4"
          >
            Open your copy
          </Link>
        </PageMessage>
      )
    }

    return (
      <>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          {inviterName} invited you to collaborate on this project.
        </p>
        <AcceptInvite
          inviterDid={inviterDid}
          rkey={rkey}
          project={project.data}
          myDid={auth.session.did}
          myHandle={auth.session.handle}
        />
      </>
    )
  }

  return <PageShell className="max-w-7xl py-8 md:px-10 lg:px-12">{body()}</PageShell>
}
