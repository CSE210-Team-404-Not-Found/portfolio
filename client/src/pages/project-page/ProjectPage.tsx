import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { useState } from 'react'
import { useAuth } from '../../auth/auth-context.ts'
import { ProfileNotFoundError, useProfile } from '../../profile/useProfile.ts'
import { CollaboratorsSection } from './collaborators/CollaboratorsSection.tsx'
import { CollaboratorUpdates } from './collaborators/CollaboratorUpdates.tsx'
import { ProjectCredit } from './ProjectCredit.tsx'
import { ProjectEditor } from './ProjectEditor.tsx'
import { splitHeroModel } from './editor/sections.ts'
import { COVER_CLASS, ProjectDescription, ProjectLayout, ProjectModelVisual, SUMMARY_CLASS, TITLE_CLASS } from './ProjectLayout.tsx'
import {
  editErrorMessage,
  useDeleteProject,
  useProject,
  useSaveProject,
  type ProjectContent,
} from './useProject.ts'

// /profile/:handle/project/:pid
// anyone can see this page, and the owner can edit it in place
export function ProjectPage() {
  const { handle, pid } = useParams({ from: '/profile/$handle/project/$pid' })
  // the url has their handle but the record is looked up by did
  const profile = useProfile(handle)
  const did = profile.data?.did
  const project = useProject(did, pid)
  const auth = useAuth()
  const [editing, setEditing] = useState(false)

  // you can only edit your own projects
  const isOwner = auth.status === 'signed-in' && auth.session.did === did

  function body() {
    // no account or no project with that rkey both end up here
    if (profile.error instanceof ProfileNotFoundError || project.data === null) {
      return <h1 className="mt-4 text-3xl font-semibold">Project not found</h1>
    }
    if (profile.error || project.isError) {
      return <h1 className="mt-4 text-3xl font-semibold">Couldn't load this project</h1>
    }
    if (!project.data) {
      return (
        <p role="status" className="mt-4 text-neutral-600 dark:text-neutral-400">
          Loading project…
        </p>
      )
    }
    if (editing && isOwner) {
      return (
        <EditProject
          did={did}
          rkey={pid}
          handle={handle}
          project={project.data}
          onDone={() => setEditing(false)}
        />
      )
    }
    return (
      <>
        <ProjectView
          ownerDid={did!}
          project={project.data}
          onEdit={isOwner ? () => setEditing(true) : undefined}
        />
        {/* your collaborator list is only shown to you */}
        {isOwner && (
          <>
            <CollaboratorsSection
              myDid={did!}
              rkey={pid}
              projectId={project.data.projectId}
              collaborators={project.data.collaborators}
            />
            <CollaboratorUpdates myDid={did!} handle={handle} rkey={pid} project={project.data} />
          </>
        )}
      </>
    )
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
      {body()}
    </main>
  )
}

export function ProjectView({
  ownerDid,
  project,
  onEdit,
}: {
  // whose copy of the project this is
  ownerDid: string
  project: ProjectContent
  // only there on your own projects
  onEdit?: () => void
}) {
  const presentation = splitHeroModel(project.document, !!project.thumbnailUrl)
  return (
    <ProjectLayout
      cover={project.thumbnailUrl ? <img src={project.thumbnailUrl} alt="" className={COVER_CLASS} /> : presentation.hero ? <ProjectModelVisual node={presentation.hero} /> : undefined}
      title={
        <>
          <h1 className={TITLE_CLASS}>{project.title}</h1>
          <ProjectCredit ownerDid={ownerDid} project={project} />
        </>
      }
      summary={project.summary && <p className={SUMMARY_CLASS}>{project.summary}</p>}
      action={
        onEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="shrink-0 rounded-lg border border-neutral-300 px-4 py-2 text-sm hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
          >
            Edit project
          </button>
        )
      }
    >
      <ProjectDescription content={presentation.document} />
    </ProjectLayout>
  )
}

// the same page with everything editable, after clicking Edit project
function EditProject({
  did,
  rkey,
  handle,
  project,
  onDone,
}: {
  did?: string
  rkey: string
  handle: string
  project: ProjectContent
  onDone: () => void
}) {
  const save = useSaveProject(did, rkey)
  const remove = useDeleteProject(did, rkey)
  const navigate = useNavigate()

  const error =
    (save.error && editErrorMessage(save.error, "Couldn't save the project. Check your connection and try again.")) ||
    (remove.error && editErrorMessage(remove.error, "Couldn't delete the project. Check your connection and try again."))

  return (
    <ProjectEditor
      initial={project}
      saving={save.isPending || remove.isPending}
      error={error || undefined}
      onSave={(draft) => {
        remove.reset()
        save.mutate(draft, { onSuccess: onDone })
      }}
      onCancel={onDone}
      onDelete={() => {
        save.reset()
        remove.mutate(undefined, {
          onSuccess: () => void navigate({ to: '/profile/$handle', params: { handle } }),
        })
      }}
    />
  )
}
