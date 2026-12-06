import { describe, expect, it, vi } from 'vitest'
import type { JSONContent } from '@tiptap/core'
import { parseCid, type BlobRef } from '@atproto/lex'
import { isYoutubeUrl } from './document-schema.ts'
import {
  dataUrlBlob,
  hydrateDocument,
  prepareDocument,
  validateMedia,
} from './media.ts'

// the 3d viewer needs webgl, which jsdom doesn't have
vi.mock('@google/model-viewer', () => ({}))

const DID = 'did:plc:alice'
const image = 'data:image/png;base64,aGVsbG8='
const document = (src = image): JSONContent => ({
  type: 'doc',
  content: [{ type: 'image', attrs: { src, alt: 'Example' } }],
})
const IMAGE_CID = 'bafkreidbaxlmy5vpiabsl2knlcgoken6lp63w45ug7ofd3fehel5pjb6hu'
const ref: BlobRef = { $type: 'blob', ref: parseCid(IMAGE_CID), mimeType: 'image/png', size: 5 }

describe('project media storage', () => {
  it('uploads new media, points it at the pds, and reopens it from wherever they are now', async () => {
    const uploadBlob = vi.fn().mockResolvedValue(ref)
    const result = await prepareDocument(document(), uploadBlob, DID, 'https://my-pds.example', [])
    expect(uploadBlob).toHaveBeenCalledOnce()
    expect(result.media).toEqual([ref])
    expect(JSON.stringify(result.document)).not.toContain('data:')
    expect(result.document.content![0].attrs).toMatchObject({
      src: `https://my-pds.example/xrpc/com.atproto.sync.getBlob?did=did%3Aplc%3Aalice&cid=${IMAGE_CID}`,
      mediaCid: IMAGE_CID,
    })

    // they moved to another pds since saving
    const hydrated = hydrateDocument(result.document, DID, 'https://new-pds.example', result.media)
    expect(hydrated.content![0].attrs?.src).toContain('https://new-pds.example/')

    // saving again keeps the blob instead of uploading it a second time
    const savedAgain = await prepareDocument(hydrated, uploadBlob, DID, 'https://new-pds.example', result.media)
    expect(uploadBlob).toHaveBeenCalledOnce()
    expect(savedAgain.media).toEqual([ref])
  })

  it('reopens saved media from a pds on plain http, like the local network', async () => {
    const uploadBlob = vi.fn().mockResolvedValue(ref)
    const localPds = 'http://localhost:2583'
    const saved = await prepareDocument(document(), uploadBlob, DID, localPds, [])

    const hydrated = hydrateDocument(saved.document, DID, localPds, saved.media)
    expect(hydrated.content![0].attrs?.src).toContain(`${localPds}/`)
    // saving it again keeps the saved file
    const savedAgain = await prepareDocument(hydrated, uploadBlob, DID, localPds, saved.media)
    expect(savedAgain.media).toEqual([ref])
  })

  it('still rejects new media that is an http url rather than a file', () => {
    expect(() => validateMedia(document('http://example.com/cat.png'))).toThrow('Unsupported media format')
  })

  it('accepts an audio recording the pds reports as video/webm', async () => {
    const recordingRef: BlobRef = {
      $type: 'blob',
      ref: parseCid('bafkreido3cizzyqescs6hlmggcspvnuuouuxvpih3nzzddov6nx47lvrdm'),
      mimeType: 'video/webm',
      size: 5,
    }
    const uploadBlob = vi.fn().mockResolvedValue(recordingRef)
    const audio: JSONContent = {
      type: 'doc',
      content: [{ type: 'audioRecording', attrs: { src: 'data:video/webm;base64,aGVsbG8=' } }],
    }
    const prepared = await prepareDocument(audio, uploadBlob, DID, 'https://pds.example', [])
    expect(prepared.media).toEqual([recordingRef])
    expect(() => hydrateDocument(prepared.document, DID, 'https://pds.example', prepared.media)).not.toThrow()
    expect(() =>
      validateMedia({
        type: 'doc',
        content: [{ type: 'audioRecording', attrs: { src: 'data:video/mp4;base64,aGVsbG8=' } }],
      }),
    ).toThrow('Unsupported media type')
  })

  it('uploads the same file once and drops media taken out of the document', async () => {
    const uploadBlob = vi.fn().mockResolvedValue(ref)
    const duplicate: JSONContent = { type: 'doc', content: [document().content![0], document().content![0]] }
    expect((await prepareDocument(duplicate, uploadBlob, DID, 'https://pds.example', [])).media).toHaveLength(1)
    expect(uploadBlob).toHaveBeenCalledOnce()
    expect((await prepareDocument({ type: 'doc' }, uploadBlob, DID, 'https://pds.example', [ref])).media).toEqual([])
  })

  it('refuses to reopen a document whose media is missing from the record', () => {
    const saved: JSONContent = {
      type: 'doc',
      content: [{ type: 'image', attrs: { src: 'https://old.example/x', mediaCid: 'bafkreiarkb5a4l26nhk57jakmkq3263o4v7gxtmfyz6jxbbrwnx76ioeg4' } }],
    }
    expect(() => hydrateDocument(saved, DID, 'https://pds.example', [])).toThrow('missing')
  })

  it('accepts YouTube links and rejects lookalike hosts and missing video ids', () => {
    expect(isYoutubeUrl('https://www.youtube.com/watch?v=abcdefghijk')).toBe(true)
    expect(isYoutubeUrl('https://youtu.be/abcdefghijk?t=12')).toBe(true)
    expect(isYoutubeUrl('https://www.youtube-nocookie.com/embed/abcdefghijk')).toBe(true)
    expect(isYoutubeUrl('https://youtube.com.evil.example/watch?v=abcdefghijk')).toBe(false)
    expect(isYoutubeUrl('https://youtube.com/watch?v=')).toBe(false)
    expect(isYoutubeUrl('not a url')).toBe(false)
  })

  it('rejects unsafe links and videos that are not on YouTube', () => {
    const link = { type: 'link', attrs: { href: 'javascript:alert(1)' } }
    expect(() =>
      validateMedia({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x', marks: [link] }] }] }),
    ).toThrow('http://, https://, or mailto:')
    expect(() => validateMedia({ type: 'doc', content: [{ type: 'youtube', attrs: { src: 'https://example.com/v' } }] })).toThrow(
      'YouTube',
    )
  })

  it('rejects unsafe sources, unsupported data, too many images, and big files', () => {
    expect(() => validateMedia(document('javascript:alert(1)'))).toThrow()
    expect(() => validateMedia(document('data:image/svg+xml;base64,aGVsbG8='))).toThrow('Unsupported media type')
    expect(() =>
      validateMedia({ type: 'doc', content: Array.from({ length: 6 }, () => document().content![0]) }),
    ).toThrow('up to 5 images')
    expect(() => validateMedia(document(`data:image/png;base64,${btoa('x'.repeat(1024 * 1024 + 1))}`))).toThrow('1 MB')
    expect(dataUrlBlob('data:audio/webm;codecs=opus;base64,aGVsbG8=').type).toBe('audio/webm;codecs=opus')
  })
})
