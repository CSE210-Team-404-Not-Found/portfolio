import { parseCid } from '@atproto/lex'
import { describe, expect, it } from 'vitest'
import { getBlobUrl } from './blob-url.ts'

const PDS = 'https://pds.example.com'
const DID = 'did:plc:abc123'
const CID = 'bafkreiaf53wc24eek2knhoujvwpbynfwwtmamj24hrr3qqsbuqfoiwi4uq'

describe('getBlobUrl', () => {
  it('builds a getBlob url from a blob in a record', () => {
    const blob = { $type: 'blob' as const, ref: parseCid(CID), mimeType: 'image/png', size: 1234 }

    const url = new URL(getBlobUrl(PDS, DID, blob))
    expect(url.origin).toBe(PDS)
    expect(url.pathname).toBe('/xrpc/com.atproto.sync.getBlob')
    expect(url.searchParams.get('did')).toBe(DID)
    expect(url.searchParams.get('cid')).toBe(CID)
  })

  it('works with the older blob shape too', () => {
    const url = new URL(getBlobUrl(PDS, DID, { cid: CID, mimeType: 'image/jpeg' }))
    expect(url.searchParams.get('cid')).toBe(CID)
  })
})
