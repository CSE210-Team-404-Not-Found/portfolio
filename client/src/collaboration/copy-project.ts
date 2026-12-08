import { Client, getBlobCidString, type BlobRef, type DidString } from '@atproto/lex'
import { rkeyOf } from '../atproto/records.ts'
import projectLexicon, { type Collaborator, type EditCount, type Group } from '../lexicons/com/at-folio/project.ts'
import { hydrateDocument, uploadDocument } from '../projects/media.ts'
import { signedInClient } from '../atproto/pds-client.ts'
import { getPdsUrl } from '../atproto/resolve-pds.ts'

/** How many files have been copied so far, for a progress bar. */
export type CopyProgress = { done: number; total: number }

type CopyProjectOptions = {
  // whose copy to copy from
  fromDid: DidString
  fromRkey: string
  // the signed in user, who gets the copy
  myDid: DidString
  // the collaborator list to save on the copy
  collaborators: Collaborator[]
  onProgress: (progress: CopyProgress) => void
  // replace your existing copy with this rkey, instead of making a new one
  intoRkey?: string
  // the edit counts to save, if not the same as theirs
  edits?: EditCount[]
  // the group invite joined through, when accepting one
  group?: Group
}

/**
 * Copies someone's project into the signed in user's PDS, and gives back the copy's rkey.
 * Used to accept an invite (a new copy) and to take a collaborator's changes (replacing your copy).
 * The copy keeps their projectId, and their edit counts unless `edits` says otherwise.
 * Their group invite is never copied: a new copy gets `group`, and a replaced one keeps its own.
 *
 * A record can only use files stored in its own PDS, so every file is downloaded from their PDS
 * and uploaded to yours. Files are named by their content, so they keep the same IDs, and
 * files your copy already has aren't uploaded again.
 */
export async function copyProject({
  fromDid,
  fromRkey,
  myDid,
  collaborators,
  onProgress,
  intoRkey,
  edits,
  group,
}: CopyProjectOptions) {
  const from = new Client(await getPdsUrl(fromDid))
  const original = (await from.get(projectLexicon, { repo: fromDid, rkey: fromRkey })).value
  const me = await signedInClient(myDid)

  // the files your copy already has, so they can be reused instead of uploaded
  const mine = intoRkey ? (await me.get(projectLexicon, { rkey: intoRkey })).value : undefined
  const filesIHave = [...(mine?.thumbnail ? [mine.thumbnail] : []), ...(mine?.media ?? [])]

  // the thumbnail and media, plus the description which is uploaded as two files
  const total = (original.thumbnail ? 1 : 0) + (original.media?.length ?? 0) + (original.tiptapJson ? 2 : 0)
  let done = 0
  function countFiles(count: number) {
    done += count
    onProgress({ done, total })
  }
  onProgress({ done, total })

  async function download(ref: BlobRef) {
    return (await from.getBlob(fromDid, getBlobCidString(ref))).body
  }
  async function upload(blob: Blob) {
    return (await me.uploadBlob(blob)).body.blob
  }
  async function copyFile(ref: BlobRef) {
    const cid = getBlobCidString(ref)
    const alreadyHave = filesIHave.find((file) => getBlobCidString(file) === cid)
    const copied = alreadyHave ?? (await upload(new Blob([await download(ref)], { type: ref.mimeType })))
    countFiles(1)
    return copied
  }

  const thumbnail = original.thumbnail && (await copyFile(original.thumbnail))
  const media: BlobRef[] = []
  for (const ref of original.media ?? []) media.push(await copyFile(ref))

  // the saved description links to their media, so point it at the copies on your pds
  // the html is generated again for the same reason, rather than copied
  let description = {}
  if (original.tiptapJson) {
    const saved = JSON.parse(new TextDecoder().decode(await download(original.tiptapJson)))
    const document = hydrateDocument(saved, myDid, await getPdsUrl(myDid), media)
    description = await uploadDocument(document, upload)
    countFiles(2)
  }

  const copy = {
    ...original,
    group: group ?? mine?.group,
    ...(thumbnail && { thumbnail }),
    ...(media.length > 0 && { media }),
    ...description,
    ...(edits && { edits }),
    collaborators,
  }
  if (!copy.group) delete copy.group
  if (intoRkey) {
    await me.put(projectLexicon, copy, { rkey: intoRkey })
    return intoRkey
  }
  const { uri } = await me.create(projectLexicon, copy)
  return rkeyOf(uri)
}
