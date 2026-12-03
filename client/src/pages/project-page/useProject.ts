import { Client, getBlobCidString, isTidString, type DidString } from '@atproto/lex'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { generateHTML, type JSONContent } from '@tiptap/core'
import projectLexicon, { type Collaborator, type Main as ProjectRecord } from '../../lexicons/com/at-folio/project.ts'
import { getBlobUrl } from '../../profile/blob-url.ts'
import { isNotAllowed, isRecordNotFound, signedInClient } from '../../profile/pds-client.ts'
import { getPdsUrl } from '../../profile/resolve-pds.ts'
import { incrementEditCount } from '../../collaboration/edit-counts.ts'
import { projectExtensions } from './editor/extensions.ts'
import {
  EditorError,
  hasModel,
  hydrateDocument,
  MAX_DOCUMENT_SIZE,
  prepareDocument,
  validateMedia,
  walkDocument,
} from './editor/media.ts'

const MAX_DESCRIPTION_LENGTH = 20_000

/** Everything the project page shows. */
export type ProjectContent = {
  title: string
  summary: string
  document: JSONContent
  thumbnailUrl?: string
  // shared by every collaborator's copy, missing on projects saved before collaboration
  projectId?: string
  collaborators: Collaborator[]
}

/** What the editor hands back to save. */
export type ProjectDraft = {
  title: string
  summary: string
  document: JSONContent
  // only set when they picked a new one
  thumbnailFile?: File
}

const EMPTY_DOCUMENT: JSONContent = { type: 'doc', content: [{ type: 'paragraph' }] }

/** Loads one project with its description. Gives back null if it doesn't exist. */
export function useProject(did: string | undefined, rkey: string) {
  return useQuery({
    queryKey: ['project', did, rkey],
    queryFn: async (): Promise<ProjectContent | null> => {
      // project ids are always tids so anything else can't be one
      if (!isTidString(rkey)) return null
      const pdsUrl = await getPdsUrl(did!)
      const client = new Client(pdsUrl)
      let record: ProjectRecord
      try {
        record = (await client.get(projectLexicon, { repo: did as DidString, rkey })).value
      } catch (error) {
        if (isRecordNotFound(error)) return null
        throw error
      }

      let document = EMPTY_DOCUMENT
      // the json is the source of truth, the html is only for other apps
      if (record.tiptapJson) {
        const blob = await client.getBlob(did as DidString, getBlobCidString(record.tiptapJson))
        const saved = JSON.parse(new TextDecoder().decode(blob.body))
        document = hydrateDocument(saved, did!, pdsUrl, record.media ?? [])
      }
      if (hasModel(document)) await import('@google/model-viewer')

      return {
        title: record.title,
        summary: record.summary,
        document,
        thumbnailUrl: record.thumbnail && getBlobUrl(pdsUrl, did!, record.thumbnail),
        projectId: record.projectId,
        collaborators: record.collaborators ?? [],
      }
    },
    // the did comes from their bluesky profile so wait until that has loaded
    enabled: !!did,
    staleTime: 5 * 60 * 1000,
  })
}

function byteLength(text: string) {
  return new TextEncoder().encode(text).byteLength
}

/** Creates the project, or replaces it when there's an rkey. Gives back its rkey. */
async function saveProject(did: string, rkey: string | undefined, draft: ProjectDraft) {
  const title = draft.title.trim()
  const summary = draft.summary.trim()
  // checked before anything is uploaded
  if (!title || !summary) throw new EditorError('Enter a title and summary.')
  let textLength = 0
  walkDocument(draft.document, (node) => {
    textLength += node.text?.length ?? 0
  })
  if (textLength > MAX_DESCRIPTION_LENGTH) {
    throw new EditorError('Description must be 20,000 characters or fewer.')
  }
  validateMedia(draft.document)

  const client = await signedInClient(did)
  const uploadBlob = async (blob: Blob) => (await client.uploadBlob(blob)).body.blob

  // put replaces the whole record so start from what's there
  // that way anything we don't edit doesn't get wiped
  const existing: Partial<ProjectRecord> = rkey ? (await client.get(projectLexicon, { rkey })).value : {}
  const { thumbnail: savedThumbnail, media: savedMedia, ...kept } = existing

  // saved media points at their pds so it shows up on the page
  const pdsUrl = await getPdsUrl(did)
  const prepared = await prepareDocument(draft.document, uploadBlob, did, pdsUrl, savedMedia ?? [])
  const jsonText = JSON.stringify(prepared.document)
  const htmlText = generateHTML(prepared.document, projectExtensions())
  if (byteLength(jsonText) > MAX_DOCUMENT_SIZE || byteLength(htmlText) > MAX_DOCUMENT_SIZE) {
    throw new EditorError('Description is too large to save (500 KB limit).')
  }

  const thumbnail = draft.thumbnailFile ? await uploadBlob(draft.thumbnailFile) : savedThumbnail
  const record = {
    ...kept,
    // projects made before collaboration get one the next time they're saved
    projectId: existing.projectId ?? crypto.randomUUID(),
    edits: incrementEditCount(existing.edits ?? [], did as DidString),
    title,
    summary,
    descriptionFormat: 'tiptap-media-v1',
    tiptapJson: await uploadBlob(new Blob([jsonText], { type: 'application/json' })),
    tiptapHtml: await uploadBlob(new Blob([htmlText], { type: 'text/html' })),
    // left out when there are none instead of saved empty
    ...(thumbnail && { thumbnail }),
    ...(prepared.media.length > 0 && { media: prepared.media }),
  }

  if (rkey) {
    await client.put(projectLexicon, record, { rkey })
    return rkey
  }
  const { uri } = await client.create(projectLexicon, record)
  // the uri ends in the rkey (at://did/collection/rkey)
  return uri.split('/').pop()!
}

/** Saves a project to the signed in user's PDS. Leave out the rkey to create one. */
export function useSaveProject(did: string | undefined, rkey?: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (draft: ProjectDraft) => saveProject(did!, rkey, draft),
    // load them again so the pages show what was just saved
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['projects', did] }),
        queryClient.invalidateQueries({ queryKey: ['project', did] }),
      ])
    },
  })
}

/** Deletes one of the signed in user's projects. */
export function useDeleteProject(did: string | undefined, rkey: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const client = await signedInClient(did!)
      await client.delete(projectLexicon, { rkey })
    },
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: ['project', did, rkey] })
      await queryClient.invalidateQueries({ queryKey: ['projects', did] })
    },
  })
}

/** What to tell them when saving or deleting fails. */
export function editErrorMessage(error: Error, fallback: string) {
  if (error instanceof EditorError) return error.message
  if (isNotAllowed(error)) {
    return "This session can't change your projects. Sign out and sign in again to grant project access."
  }
  return fallback
}
