import { Link, useParams } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useAuth } from '../../auth/auth-context.ts'
import { useProjectCopy } from '../../collaboration/useCollaborators.ts'
import { useProfile } from '../../profile/useProfile.ts'
import { useProject } from '../project-page/useProject.ts'
import { AcceptInvite } from './AcceptInvite.tsx'

// /invite/:did/:rkey
// someone added as a collaborator opens this link to get their own copy of the project
// :did and :rkey point at the inviter's copy
export function InvitePage() {
  const { did: inviterDid, rkey } = useParams({ from: '/invite/$did/$rkey' })
  const auth = useAuth()
  const inviter = useProfile(inviterDid)
  const project = useProject(inviterDid, rkey)
  const myDid = auth.status === 'signed-in' ? auth.session.did : undefined
  // if you already have a copy, there's nothing to accept
  const myCopy = useProjectCopy(myDid, project.data?.projectId)
  const inviterName = inviter.data?.handle ? `@${inviter.data.handle}` : 'the person who invited you'

  function body() {
    if (auth.status === 'loading' || auth.status === 'redirecting') return <Status>Loading…</Status>
    if (auth.status === 'signed-out') {
      return (
        <Message title="Sign in to accept this invite">
          {/* sign-in always comes back to the home page */}
          <Link to="/login" className="font-medium underline underline-offset-4">
            Sign in
          </Link>
          , then open this invite link again.
        </Message>
      )
    }
    if (project.data === null) return <Message title="Invite not found">This project doesn't exist anymore.</Message>
    if (project.isError) return <Message title="Couldn't load this invite">Check your connection and try again.</Message>
    if (!project.data) return <Status>Loading invite…</Status>

    // the inviter has to list you, so a forwarded link doesn't work for anyone else
    const invited = project.data.collaborators.some((collaborator) => collaborator.did === auth.session.did)
    if (!invited || !project.data.projectId) {
      return (
        <Message title="This invite isn't for you">
          Ask {inviterName} to add you as a collaborator, then open the link again.
        </Message>
      )
    }

    if (myCopy.isError) return <Message title="Couldn't load this invite">Check your connection and try again.</Message>
    if (myCopy.isPending) return <Status>Loading invite…</Status>
    if (myCopy.data) {
      return (
        <Message title="You've already joined this project">
          <Link
            to="/profile/$handle/project/$pid"
            params={{ handle: auth.session.handle, pid: myCopy.data.rkey }}
            className="font-medium underline underline-offset-4"
          >
            Open your copy
          </Link>
        </Message>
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

  return <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-8 md:px-10 lg:px-12">{body()}</main>
}

function Status({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="text-neutral-600 dark:text-neutral-400">
      {children}
    </p>
  )
}

function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <h1 className="text-3xl font-semibold">{title}</h1>
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">{children}</p>
    </>
  )
}
