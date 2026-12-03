import { Client, type DidString } from '@atproto/lex'
import { useQuery } from '@tanstack/react-query'
import projectLexicon from '../lexicons/com/at-folio/project.ts'
import { getBlobUrl } from './blob-url.ts'
import { getPdsUrl } from './resolve-pds.ts'

// what the project cards show
export type Project = {
  rkey: string
  title: string
  summary: string
  thumbnailUrl?: string
}

/** Loads someone's public projects straight from their PDS. */
export function useProjects(did: string | undefined) {
  return useQuery({
    queryKey: ['projects', did],
    queryFn: async (): Promise<Project[]> => {
      const pdsUrl = await getPdsUrl(did!)
      const projects: Project[] = []
      // goes through every page of their records
      // tanstack query already retries failed requests so lex doesn't need to as well
      const records = new Client(pdsUrl).listAll(projectLexicon, { repo: did as DidString, maxRetries: 0 })
      for await (const record of records) {
        // skips records that don't match the lexicon
        if (!record.valid) continue
        const { title, summary, thumbnail } = record.value
        projects.push({
          // the uri ends in the rkey (at://did/collection/rkey)
          rkey: record.uri.split('/').pop()!,
          title,
          summary,
          thumbnailUrl: thumbnail && getBlobUrl(pdsUrl, did!, thumbnail),
        })
      }
      return projects
    },
    // the did comes from their bluesky profile so wait until that has loaded
    enabled: !!did,
    staleTime: 5 * 60 * 1000,
  })
}
