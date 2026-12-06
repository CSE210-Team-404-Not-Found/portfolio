import type { DidString } from '@atproto/lex'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { useState } from 'react'
import { useAuth } from '../../auth/auth-context.ts'
import { Button } from '../../components/ui/Button.tsx'
import { LoadingStatus } from '../../components/ui/LoadingStatus.tsx'
import { PageMessage } from '../../components/ui/PageMessage.tsx'
import { PageShell } from '../../components/ui/PageShell.tsx'
import { ProfileNotFoundError, useProfile } from '../../profile/useProfile.ts'
import { CollaboratorsSection } from './collaborators/CollaboratorsSection.tsx'
import { CollaboratorUpdates } from './collaborators/CollaboratorUpdates.tsx'
import { ProjectCredit } from './ProjectCredit.tsx'
import { ProjectEditor } from './ProjectEditor.tsx'
import { COVER_CLASS, ProjectDescription, ProjectLayout, SUMMARY_CLASS, TITLE_CLASS } from './ProjectLayout.tsx'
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
      return <PageMessage className="mt-4" title="Project not found" />
    }
    if (profile.error || project.isError) {
      return <PageMessage className="mt-4" title="Couldn't load this project" />
    }
    // the did comes with the profile, so until then the project can't have loaded either
    if (!did || !project.data) {
      return <LoadingStatus className="mt-4">Loading project…</LoadingStatus>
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
          ownerDid={did}
          project={project.data}
          onEdit={isOwner ? () => setEditing(true) : undefined}
        />
        {/* your collaborator list is only shown to you */}
        {isOwner && (
          <>
            <CollaboratorsSection
              myDid={did}
              rkey={pid}
              projectId={project.data.projectId}
              collaborators={project.data.collaborators}
            />
            <CollaboratorUpdates myDid={did} handle={handle} rkey={pid} project={project.data} />
          </>
        )}
      </>
    )
  }

  return (
    <PageShell className="max-w-3xl py-10">
      <Link
        to="/profile/$handle"
        params={{ handle }}
        className="text-sm underline-offset-4 hover:underline"
      >
        ← Back to @{handle}
      </Link>
      {body()}
    </PageShell>
  )
}

export function ProjectView({
  ownerDid,
  project,
  onEdit,
}: {
  // whose copy of the project this is
  ownerDid: DidString
  project: ProjectContent
  // only there on your own projects
  onEdit?: () => void
}) {
  return (
    <ProjectLayout
      cover={project.thumbnailUrl && <img src={project.thumbnailUrl} alt="" className={COVER_CLASS} />}
      title={
        <>
          <h1 className={TITLE_CLASS}>{project.title}</h1>
          <ProjectCredit ownerDid={ownerDid} project={project} />
        </>
      }
      summary={project.summary && <p className={SUMMARY_CLASS}>{project.summary}</p>}
      action={
        onEdit && (
          <Button variant="secondary" className="shrink-0" onClick={onEdit}>
            Edit project
          </Button>
        )
      }
    >
      <ProjectDescription content={project.document} />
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
  did: DidString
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
