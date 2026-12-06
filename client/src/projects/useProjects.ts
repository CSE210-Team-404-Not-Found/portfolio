import { Client, type DidString } from '@atproto/lex'
import { skipToken, useQuery } from '@tanstack/react-query'
import { rkeyOf } from '../atproto/records.ts'
import projectLexicon from '../lexicons/com/at-folio/project.ts'
import { queryKeys } from '../query/keys.ts'
import { getBlobUrl } from '../atproto/blob-url.ts'
import { getPdsUrl } from '../atproto/resolve-pds.ts'

// what the project cards show
export type Project = {
  rkey: string
  title: string
  summary: string
  thumbnailUrl?: string
}

/** Loads someone's public projects straight from their PDS. */
async function loadProjects(did: DidString): Promise<Project[]> {
  const pdsUrl = await getPdsUrl(did)
  const projects: Project[] = []
  // goes through every page of their records
  // tanstack query already retries failed requests so lex doesn't need to as well
  const records = new Client(pdsUrl).listAll(projectLexicon, { repo: did, maxRetries: 0 })
  for await (const record of records) {
    // skips records that don't match the lexicon
    if (!record.valid) continue
    const { title, summary, thumbnail } = record.value
    projects.push({
      rkey: rkeyOf(record.uri),
      title,
      summary,
      thumbnailUrl: thumbnail && getBlobUrl(pdsUrl, did, thumbnail),
    })
  }
  return projects
}

/** Someone's public projects. Waits for the did, which comes from their Bluesky profile. */
export function useProjects(did: DidString | undefined) {
  return useQuery({
    queryKey: queryKeys.projects(did),
    queryFn: did ? () => loadProjects(did) : skipToken,
  })
}
