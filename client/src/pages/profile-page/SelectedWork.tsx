import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { Plus } from 'lucide-react'
import type { Project } from '../../projects/useProjects.ts'
import { ProjectCard } from './ProjectCard.tsx'
import { ProjectArrangement } from './ProjectArrangement.tsx'
import { Button } from '../../components/ui/Button.tsx'
import { LoadingStatus } from '../../components/ui/LoadingStatus.tsx'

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
  onSaveOrder?: (order: string[]) => Promise<unknown>
}

// grid of project cards, 2 columns on bigger screens and 1 on phones
export function SelectedWork({
  handle,
  name,
  subtitle,
  projects,
  failed,
  isOwner,
  onSaveOrder,
}: SelectedWorkProps) {
  const [arranging, setArranging] = useState(false)
  const [saved, setSaved] = useState(false)
  return (
    <section
      id="work"
      aria-labelledby="work-heading"
      className="border-t border-neutral-200 py-12 dark:border-neutral-800"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 id="work-heading" className="text-2xl font-medium">
          Selected work
        </h2>
        {isOwner && (
          <div className="flex flex-wrap items-center gap-3">
            {!arranging && onSaveOrder && !failed && projects && projects.length > 1 && (
              <Button variant="secondary" onClick={() => { setSaved(false); setArranging(true) }}>Arrange projects</Button>
            )}
          </div>
        )}
      </div>
      {subtitle && (
        <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">{subtitle}</p>
      )}
      {isOwner && arranging && onSaveOrder && projects && !failed ? (
        <ProjectArrangement
          handle={handle}
          projects={projects}
          onSave={async (order) => { await onSaveOrder(order); setSaved(true) }}
          onDone={() => setArranging(false)}
        />
      ) : <ProjectList handle={handle} projects={projects} failed={failed} isOwner={isOwner} />}
      {isOwner && saved && <p role="status" className="mt-4 text-sm text-taupe">Project order saved.</p>}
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
        {isOwner && <><Link to="/profile/$handle/project/new" params={{ handle }} className="font-medium underline underline-offset-4">Add your first project</Link>{' '}to start your portfolio.</>}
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
      {isOwner && (
        <li>
          {/* a ghost card at the end of the grid that starts a new project */}
          <Link
            to="/profile/$handle/project/new"
            params={{ handle }}
            className="flex aspect-[2/1] flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-beige text-sm font-medium text-taupe transition-colors hover:bg-warm-gray/40"
          >
            <Plus size={20} aria-hidden="true" />
            Add a project
          </Link>
        </li>
      )}
    </ul>
  )
}
