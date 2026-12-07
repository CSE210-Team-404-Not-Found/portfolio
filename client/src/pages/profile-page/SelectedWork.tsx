import { Link } from '@tanstack/react-router'
import { buttonClass } from '../../components/ui/button-class.ts'
import { LoadingStatus } from '../../components/ui/LoadingStatus.tsx'
import type { Project } from '../../projects/useProjects.ts'
import { ProjectCard } from './ProjectCard.tsx'

type SelectedWorkProps = {
  handle: string
  name: string
  // optional line under the heading that they write themselves
  subtitle?: string
  // undefined while they're still loading
  projects?: Project[]
  // their pds couldn't be reached
  failed?: boolean
  // it's your own profile so you can add projects
  isOwner?: boolean
}

// grid of project cards, 2 columns on bigger screens and 1 on phones
export function SelectedWork({
  handle,
  name,
  subtitle,
  projects,
  failed,
  isOwner,
}: SelectedWorkProps) {
  return (
    <section
      id="work"
      aria-labelledby="work-heading"
      className="border-t border-neutral-200 py-12 dark:border-neutral-800"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 id="work-heading" className="text-2xl font-medium">
          Selected work
        </h2>
        {isOwner && (
          <Link to="/profile/$handle/project/new" params={{ handle }} className={buttonClass('secondary')}>
            New project
          </Link>
        )}
      </div>
      {subtitle && (
        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">{subtitle}</p>
      )}
      <ProjectList handle={handle} projects={projects} failed={failed} isOwner={isOwner} />
      {/* goes back up to the intro like the link under the grid in figma */}
      <a
        href="#about"
        className="mt-8 inline-block text-sm text-neutral-600 underline-offset-4 hover:underline dark:text-neutral-400"
      >
        More about {name} ↗
      </a>
    </section>
  )
}

function ProjectList({
  handle,
  projects,
  failed,
  isOwner,
}: Pick<SelectedWorkProps, 'handle' | 'projects' | 'failed' | 'isOwner'>) {
  // the rest of the profile still shows even if the projects don't load
  if (failed) {
    return <p className="mt-2 text-neutral-600 dark:text-neutral-400">Couldn't load projects.</p>
  }
  if (!projects) {
    return <LoadingStatus className="mt-2">Loading projects…</LoadingStatus>
  }
  if (projects.length === 0) {
    return (
      <p className="mt-2 text-neutral-600 dark:text-neutral-400">
        No projects yet.{' '}
        {/* on your own page, the empty state is the invitation */}
        {isOwner && (
          <>
            <Link
              to="/profile/$handle/project/new"
              params={{ handle }}
              className="font-medium underline underline-offset-4"
            >
              Add your first project
            </Link>{' '}
            to start your portfolio.
          </>
        )}
      </p>
    )
  }
  return (
    <ul className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2">
      {projects.map((project, i) => (
        <li key={project.rkey}>
          <ProjectCard handle={handle} project={project} index={i} />
        </li>
      ))}
    </ul>
  )
}
