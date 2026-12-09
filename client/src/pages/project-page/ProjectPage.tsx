import type { DidString } from '@atproto/lex'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { useState } from 'react'
import { useAuth } from '../../auth/auth-context.ts'
import { LoadingStatus } from '../../components/ui/LoadingStatus.tsx'
import { PageMessage } from '../../components/ui/PageMessage.tsx'
import { PageShell } from '../../components/ui/PageShell.tsx'
import { PageAccents } from '../../components/PageAccents.tsx'
import { useDocumentTitle } from '../../components/useDocumentTitle.ts'
import { ProfileNotFoundError, useProfile } from '../../profile/useProfile.ts'
import { CollaboratorsSection } from './collaborators/CollaboratorsSection.tsx'
import { CollaboratorUpdates } from './collaborators/CollaboratorUpdates.tsx'
import { ProjectEditor } from './ProjectEditor.tsx'
import { ProjectView } from './ProjectView.tsx'
import {
  editErrorMessage,
  useDeleteProject,
  useProject,
  useSaveProject,
  type ProjectContent,
} from '../../projects/useProject.ts'

// /profile/:handle/project/:rkey
// anyone can see this page, and the owner can edit it in place
export function ProjectPage() {
  const { handle, rkey } = useParams({ from: '/profile/$handle/project/$rkey' })
  // the url has their handle but the record is looked up by did
  const profile = useProfile(handle)
  const ownerDid = profile.data?.did
  const project = useProject(ownerDid, rkey)
  const auth = useAuth()
  const [editing, setEditing] = useState(false)
  useDocumentTitle(project.data === null ? 'Project not found' : project.data && `${project.data.title} · @${handle}`)

  // you can only edit your own projects
  const isOwner = auth.status === 'signed-in' && auth.session.did === ownerDid

  function body() {
    // no account or no project with that rkey both end up here
    if (profile.error instanceof ProfileNotFoundError || project.data === null) {
      return (
        <PageMessage className="mt-4" title="Project not found">
          There's no project at this address. It may have been deleted.
        </PageMessage>
      )
    }
    if (profile.error || project.isError) {
      return <PageMessage className="mt-4" title="Couldn't load this project" />
    }
    // the did comes with the profile, so until then the project can't have loaded either
    if (!ownerDid || !project.data) {
      return <LoadingStatus className="mt-4">Loading project…</LoadingStatus>
    }
    if (editing && isOwner) {
      return (
        <EditProject
          ownerDid={ownerDid}
          rkey={rkey}
          handle={handle}
          project={project.data}
          onDone={() => setEditing(false)}
        />
      )
    }
    return (
      <>
        <ProjectView
          ownerDid={ownerDid}
          rkey={rkey}
          project={project.data}
          onEdit={isOwner ? () => setEditing(true) : undefined}
        />
        {/* your collaborator list is only shown to you */}
        {isOwner && (
          <>
            <CollaboratorsSection
              myDid={ownerDid}
              rkey={rkey}
              projectId={project.data.projectId}
              collaborators={project.data.collaborators}
              group={project.data.group}
            />
            <CollaboratorUpdates myDid={ownerDid} handle={handle} rkey={rkey} project={project.data} />
          </>
        )}
      </>
    )
  }

  return (
    <PageShell className="relative isolate max-w-7xl py-8 md:px-10 lg:px-12">
      <PageAccents />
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

// the same page with everything editable, after clicking Edit project
function EditProject({
  ownerDid,
  rkey,
  handle,
  project,
  onDone,
}: {
  ownerDid: DidString
  rkey: string
  handle: string
  project: ProjectContent
  onDone: () => void
}) {
  const save = useSaveProject(ownerDid, rkey)
  const remove = useDeleteProject(ownerDid, rkey)
  const navigate = useNavigate()

  const error =
    (save.error && editErrorMessage(save.error, "Couldn't save the project.")) ||
    (remove.error && editErrorMessage(remove.error, "Couldn't delete the project."))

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
