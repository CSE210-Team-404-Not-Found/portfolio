import type { DidString } from '@atproto/lex'
import { Button } from '../../components/ui/Button.tsx'
import { ProjectCredit } from './ProjectCredit.tsx'
import { COVER_CLASS, ProjectDescription, ProjectLayout, SUMMARY_CLASS, TITLE_CLASS } from './ProjectLayout.tsx'
import type { ProjectContent } from '../../projects/useProject.ts'

// a project as visitors see it: cover, title with credit, summary and description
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
          {/* visitors are told whose it is; on your own page that's a given */}
          <ProjectCredit ownerDid={ownerDid} project={project} byline={!onEdit} />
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
