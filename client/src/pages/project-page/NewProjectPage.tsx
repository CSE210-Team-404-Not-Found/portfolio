import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { useAuth } from '../../auth/auth-context.ts'
import { useProfile } from '../../profile/useProfile.ts'
import { ProjectEditor } from './ProjectEditor.tsx'
import { editErrorMessage, useSaveProject } from './useProject.ts'

// /profile/:handle/project/new
// only works on your own profile
export function NewProjectPage() {
  const { handle } = useParams({ from: '/profile/$handle/project/new' })
  const profile = useProfile(handle)
  const auth = useAuth()
  const did = profile.data?.did
  const save = useSaveProject(did)
  const navigate = useNavigate()
  const isOwner = auth.status === 'signed-in' && auth.session.did === did

  function backToProfile() {
    void navigate({ to: '/profile/$handle', params: { handle } })
  }

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-8 md:px-10 lg:px-12">
      <Link
        to="/profile/$handle"
        params={{ handle }}
        className="text-sm underline-offset-4 hover:underline"
      >
        ← Back to @{handle}
      </Link>
      {profile.isPending || auth.status === 'loading' ? (
        <p role="status" className="mt-4 text-neutral-600 dark:text-neutral-400">
          Loading…
        </p>
      ) : !isOwner ? (
        <p className="mt-4 text-neutral-600 dark:text-neutral-400">
          Sign in as @{handle} to add a project here.
        </p>
      ) : (
        <ProjectEditor
          saving={save.isPending}
          error={
            save.error
              ? editErrorMessage(save.error, "Couldn't save the project. Check your connection and try again.")
              : undefined
          }
          onSave={(draft) =>
            save.mutate(draft, {
              onSuccess: (pid) =>
                void navigate({ to: '/profile/$handle/project/$pid', params: { handle, pid } }),
            })
          }
          onCancel={backToProfile}
        />
      )}
    </main>
  )
}
