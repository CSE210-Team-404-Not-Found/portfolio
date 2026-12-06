// turns an image in a record (like a project thumbnail or avatar) into a url the page can show
// reference: https://atproto.com/specs/data-model#blob-type
import { getBlobCidString, type BlobRef, type DidString } from '@atproto/lex'

// the file itself lives on their pds and getBlob hands it back by its cid
export function getBlobUrl(pdsUrl: string, did: DidString, blob: BlobRef): string {
  const params = new URLSearchParams({ did, cid: getBlobCidString(blob) })
  return `${pdsUrl}/xrpc/com.atproto.sync.getBlob?${params}`
}
