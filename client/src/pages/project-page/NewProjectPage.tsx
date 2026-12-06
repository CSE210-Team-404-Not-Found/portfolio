import type { DidString } from '@atproto/lex'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { useAuth } from '../../auth/auth-context.ts'
import { LoadingStatus } from '../../components/ui/LoadingStatus.tsx'
import { PageShell } from '../../components/ui/PageShell.tsx'
import { useProfile } from '../../profile/useProfile.ts'
import { ProjectEditor } from './ProjectEditor.tsx'
import { editErrorMessage, useSaveProject } from './useProject.ts'

// /profile/:handle/project/new
// only works on your own profile
export function NewProjectPage() {
  const { handle } = useParams({ from: '/profile/$handle/project/new' })
  const profile = useProfile(handle)
  const auth = useAuth()
  // the signed in user's did when this is their own profile; nobody else can add projects here
  const ownerDid =
    auth.status === 'signed-in' && auth.session.did === profile.data?.did ? auth.session.did : undefined

  return (
    <PageShell className="max-w-3xl py-10">
      <Link
        to="/profile/$handle"
        params={{ handle }}
        className="text-sm underline-offset-4 hover:underline"
      >
        ← Back to @{handle}
      </Link>
      {profile.isPending || auth.status === 'loading' ? (
        <LoadingStatus className="mt-4">Loading…</LoadingStatus>
      ) : !ownerDid ? (
        <p className="mt-4 text-neutral-600 dark:text-neutral-400">
          Sign in as @{handle} to add a project here.
        </p>
      ) : (
        <CreateProject did={ownerDid} handle={handle} />
      )}
    </PageShell>
  )
}

// an empty editor that saves a new project, then opens its page
function CreateProject({ did, handle }: { did: DidString; handle: string }) {
  const save = useSaveProject(did)
  const navigate = useNavigate()

  return (
    <ProjectEditor
      saving={save.isPending}
      error={
        save.error
          ? editErrorMessage(save.error, "Couldn't save the project. Check your connection and try again.")
          : undefined
      }
      onSave={(draft) =>
        save.mutate(draft, {
          onSuccess: (pid) => void navigate({ to: '/profile/$handle/project/$pid', params: { handle, pid } }),
        })
      }
      onCancel={() => void navigate({ to: '/profile/$handle', params: { handle } })}
    />
  )
}
