import type { DidString } from '@atproto/lex'
import { ShareButton } from '../../components/ShareButton.tsx'
import { Button } from '../../components/ui/Button.tsx'
import { pdslsRecordUrl } from '../../atproto/pdsls.ts'
import { $nsid as projectCollection } from '../../lexicons/com/at-folio/project.ts'
import { ProjectCredit } from './ProjectCredit.tsx'
import { COVER_CLASS, ProjectDescription, ProjectLayout, ProjectModelVisual, SUMMARY_CLASS, TITLE_CLASS } from './ProjectLayout.tsx'
import { splitHeroModel } from '../../projects/sections.ts'
import type { ProjectContent } from '../../projects/useProject.ts'

// a project as visitors see it: cover, title with credit, summary and description
export function ProjectView({
  ownerDid,
  rkey,
  project,
  onEdit,
}: {
  // whose copy of the project this is
  ownerDid: DidString
  rkey: string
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
          {/* visitors are told whose it is; on your own page that's a given */}
          <ProjectCredit ownerDid={ownerDid} project={project} byline={!onEdit} />
        </>
      }
      summary={project.summary && <p className={SUMMARY_CLASS}>{project.summary}</p>}
      action={
        <div className="flex shrink-0 flex-wrap gap-2">
          <ShareButton title={project.title} />
          {onEdit && (
            <Button variant="secondary" onClick={onEdit}>
              Edit project
            </Button>
          )}
          <a href={pdslsRecordUrl(ownerDid, projectCollection, rkey)} target="_blank" rel="noreferrer" className="self-center text-sm text-taupe underline-offset-4 hover:underline">View on PDSls ↗</a>
        </div>
      }
    >
      <ProjectDescription content={presentation.document} />
    </ProjectLayout>
  )
}
