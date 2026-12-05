import { Client, type DidString } from '@atproto/lex'
import projectLexicon, { type Main as ProjectRecord } from '../lexicons/com/at-folio/project.ts'
import { getPdsUrl } from '../profile/resolve-pds.ts'

/** Someone's copy of a project: the record, and its rkey for linking to it. */
export type ProjectCopy = {
  rkey: string
  record: ProjectRecord
}

/**
 * Looks through someone's projects for their copy of this one, matched by projectId.
 * Gives back null when they don't have one. Their records are public, so no sign-in is needed.
 */
export async function findProjectCopy(did: string, projectId: string): Promise<ProjectCopy | null> {
  const pdsUrl = await getPdsUrl(did)
  // tanstack query already retries failed requests so lex doesn't need to as well
  const records = new Client(pdsUrl).listAll(projectLexicon, { repo: did as DidString, maxRetries: 0 })
  for await (const record of records) {
    // skips records that don't match the lexicon
    if (record.valid && record.value.projectId === projectId) {
      // the uri ends in the rkey (at://did/collection/rkey)
      return { rkey: record.uri.split('/').pop()!, record: record.value }
    }
  }
  return null
}
