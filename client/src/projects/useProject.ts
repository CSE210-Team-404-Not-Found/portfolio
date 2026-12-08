import { Client, getBlobCidString, isTidString, type DidString } from '@atproto/lex'
import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { JSONContent } from '@tiptap/core'
import { getRecordIfExists, rkeyOf, updateRecord } from '../atproto/records.ts'
import projectLexicon, { type Collaborator, type EditCount, type Group, type Main as ProjectRecord } from '../lexicons/com/at-folio/project.ts'
import { getBlobUrl } from '../atproto/blob-url.ts'
import { isNotAllowed, signedInClient } from '../atproto/pds-client.ts'
import { getPdsUrl } from '../atproto/resolve-pds.ts'
import { incrementEditCount } from '../collaboration/edit-counts.ts'
import { queryKeys } from '../query/keys.ts'
import {
  EditorError,
  ensureModelViewer,
  hydrateDocument,
  prepareDocument,
  uploadDocument,
  validateMedia,
  walkDocument,
} from './media.ts'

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
  // how many edits from each person this copy includes, to compare with collaborators' copies
  edits: EditCount[]
  // the group invite this copy joined through, while it's open
  group?: Group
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
async function loadProject(did: DidString, rkey: string): Promise<ProjectContent | null> {
  // project ids are always tids so anything else can't be one
  if (!isTidString(rkey)) return null
  const pdsUrl = await getPdsUrl(did)
  const client = new Client(pdsUrl)
  const record = await getRecordIfExists(client, projectLexicon, { repo: did, rkey })
  if (!record) return null

  let document = EMPTY_DOCUMENT
  // the json is the source of truth, the html is only for other apps
  if (record.tiptapJson) {
    const blob = await client.getBlob(did, getBlobCidString(record.tiptapJson))
    const saved = JSON.parse(new TextDecoder().decode(blob.body))
    document = hydrateDocument(saved, did, pdsUrl, record.media ?? [])
  }
  await ensureModelViewer(document)

  return {
    title: record.title,
    summary: record.summary,
    document,
    thumbnailUrl: record.thumbnail && getBlobUrl(pdsUrl, did, record.thumbnail),
    projectId: record.projectId,
    collaborators: record.collaborators ?? [],
    edits: record.edits ?? [],
    group: record.group,
  }
}

/** One project with its description, or null if it doesn't exist. Waits for the did, which comes from their Bluesky profile. */
export function useProject(did: DidString | undefined, rkey: string) {
  return useQuery({
    queryKey: queryKeys.project.one(did, rkey),
    queryFn: did ? () => loadProject(did, rkey) : skipToken,
  })
}

/** The draft with its text trimmed, or an EditorError saying what's wrong. Checked before anything is uploaded. */
function checkDraft(draft: ProjectDraft): ProjectDraft {
  const title = draft.title.trim()
  const summary = draft.summary.trim()
  if (!title || !summary) throw new EditorError('Enter a title and summary.')
  let textLength = 0
  walkDocument(draft.document, (node) => {
    textLength += node.text?.length ?? 0
  })
  if (textLength > MAX_DESCRIPTION_LENGTH) {
    throw new EditorError('Description must be 20,000 characters or fewer.')
  }
  validateMedia(draft.document)
  return { ...draft, title, summary }
}

/**
 * Uploads the draft's files and puts the record together, starting from what's saved
 * so anything the editor doesn't touch is kept.
 */
async function buildProjectRecord(client: Client, did: DidString, draft: ProjectDraft, existing: Partial<ProjectRecord>) {
  const uploadBlob = async (blob: Blob) => (await client.uploadBlob(blob)).body.blob
  const { thumbnail: savedThumbnail, media: savedMedia, ...kept } = existing

  // saved media points at their pds so it shows up on the page
  const pdsUrl = await getPdsUrl(did)
  const prepared = await prepareDocument(draft.document, uploadBlob, did, pdsUrl, savedMedia ?? [])
  // uploaded before the thumbnail so a description that's too large fails first
  const description = await uploadDocument(prepared.document, uploadBlob)

  const thumbnail = draft.thumbnailFile ? await uploadBlob(draft.thumbnailFile) : savedThumbnail
  return {
    ...kept,
    // projects made before collaboration get one the next time they're saved
    projectId: existing.projectId ?? crypto.randomUUID(),
    edits: incrementEditCount(existing.edits ?? [], did),
    title: draft.title,
    summary: draft.summary,
    descriptionFormat: 'tiptap-media-v1',
    ...description,
    // left out when there are none instead of saved empty
    ...(thumbnail && { thumbnail }),
    ...(prepared.media.length > 0 && { media: prepared.media }),
  }
}

/** Creates the project, or replaces it when there's an rkey. Gives back its rkey. */
async function saveProject(did: DidString, rkey: string | undefined, draft: ProjectDraft) {
  const checked = checkDraft(draft)
  const client = await signedInClient(did)
  const build = (existing: Partial<ProjectRecord>) => buildProjectRecord(client, did, checked, existing)
  if (rkey) {
    await updateRecord(client, projectLexicon, { rkey }, build)
    return rkey
  }
  const { uri } = await client.create(projectLexicon, await build({}))
  return rkeyOf(uri)
}

/** Saves a project to the signed in user's PDS. Leave out the rkey to create one. */
export function useSaveProject(did: DidString, rkey?: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (draft: ProjectDraft) => saveProject(did, rkey, draft),
    // load them again so the pages show what was just saved
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.projects(did) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.project.all(did) }),
      ])
    },
  })
}

/** Deletes one of the signed in user's projects. */
export function useDeleteProject(did: DidString, rkey: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const client = await signedInClient(did)
      await client.delete(projectLexicon, { rkey })
    },
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: queryKeys.project.one(did, rkey) })
      await queryClient.invalidateQueries({ queryKey: queryKeys.projects(did) })
    },
  })
}

/** What to tell them when saving or deleting fails. `whatFailed` is the first sentence, like "Couldn't save the project." */
export function editErrorMessage(error: Error, whatFailed: string) {
  if (error instanceof EditorError) return error.message
  if (isNotAllowed(error)) {
    return "This session can't change your projects. Sign out and sign in again to grant project access."
  }
  return `${whatFailed} Check your connection and try again.`
}
