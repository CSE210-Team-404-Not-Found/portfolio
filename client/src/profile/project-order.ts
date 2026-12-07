import type { Project } from '../projects/useProjects.ts'

/** Keep the chosen projects first, ignoring old/deleted keys and duplicates. */
export function orderProjects(projects: Project[], savedOrder?: string[]): Project[] {
  if (!savedOrder) return projects
  const remaining = new Map(projects.map((project) => [project.rkey, project]))
  const ordered: Project[] = []
  for (const rkey of savedOrder) {
    const project = remaining.get(rkey)
    if (project) {
      ordered.push(project)
      remaining.delete(rkey)
    }
  }
  // Project keys are TIDs: ascending keys keep each new addition at the end.
  return [...ordered, ...Array.from(remaining.values()).sort((a, b) => a.rkey.localeCompare(b.rkey))]
}
