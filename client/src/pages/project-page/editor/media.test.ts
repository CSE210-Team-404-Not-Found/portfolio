import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Editor, type JSONContent } from '@tiptap/core'
import { parseCid, type BlobRef } from '@atproto/lex'
import { isYoutubeUrl, projectExtensions } from './extensions.ts'
import {
  dataUrlBlob,
  hydrateDocument,
  insertMediaFile,
  insertMediaNode,
  MAX_IMAGE_SIZE,
  MAX_MEDIA_SIZE,
  prepareDocument,
  uploadDocument,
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

const presentation = {
  widthPercent: 65, align: 'right', aspectRatio: '4:3', focalX: 30, focalY: 70, zoom: 1.5,
  caption: 'The final enclosure',
}
const sectionHeading: JSONContent = {
  type: 'heading', attrs: { level: 2, sectionId: 'enclosure', sectionLayout: 'text-left' },
  content: [{ type: 'text', text: 'Enclosure design', marks: [{ type: 'bold' }] }],
}
const styledDocument = (): JSONContent => ({
  type: 'doc',
  content: [sectionHeading, { type: 'paragraph', content: [{ type: 'text', text: 'The design process.' }] }, {
    type: 'image', attrs: { src: image, alt: 'A rounded enclosure', ...presentation },
  }],
})

function blobText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsText(blob)
  })
}

describe('project media storage', () => {
  it('keeps section and image presentation through upload, PDS migration, and another save', async () => {
    const source = styledDocument()
    const original = JSON.stringify(source)
    const uploadBlob = vi.fn().mockResolvedValue(ref)
    const saved = await prepareDocument(source, uploadBlob, DID, 'https://old-pds.example', [])
    expect(saved.document.content![0]).toEqual(sectionHeading)
    expect(saved.document.content![2].attrs).toMatchObject({ ...presentation, mediaCid: IMAGE_CID })
    expect(saved.media).toEqual([ref])
    expect(JSON.stringify(source)).toBe(original)

    const savedBeforeMigration = JSON.stringify(saved.document)
    const reopened = hydrateDocument(saved.document, DID, 'https://new-pds.example', saved.media)
    expect(reopened.content![0]).toEqual(sectionHeading)
    expect(reopened.content![2].attrs).toMatchObject({ ...presentation, mediaCid: IMAGE_CID })
    expect(reopened.content![2].attrs?.src).toContain('https://new-pds.example/')
    expect(JSON.stringify(saved.document)).toBe(savedBeforeMigration)

    const savedAgain = await prepareDocument(reopened, uploadBlob, DID, 'https://new-pds.example', saved.media)
    expect(savedAgain.document).toEqual(reopened)
    expect(savedAgain.media).toEqual([ref])
    expect(uploadBlob).toHaveBeenCalledOnce()
  })

  it('publishes matching JSON and HTML with recoverable crops, captions, section metadata and blob refs', async () => {
    const prepared = await prepareDocument(styledDocument(), vi.fn().mockResolvedValue(ref), DID, 'https://pds.example', [])
    const uploads: Blob[] = []
    await uploadDocument(prepared.document, async (blob) => { uploads.push(blob); return ref })
    expect(uploads.map((blob) => blob.type)).toEqual(['application/json', 'text/html'])
    expect(JSON.parse(await blobText(uploads[0]))).toEqual(prepared.document)
    const html = await blobText(uploads[1])
    const parsed = new DOMParser().parseFromString(html, 'text/html')
    expect(parsed.querySelector('h2')?.getAttribute('data-section-id')).toBe('enclosure')
    expect(parsed.querySelector('h2')?.getAttribute('data-section-layout')).toBe('text-left')
    const figure = parsed.querySelector('figure[data-project-image]')!
    expect(figure.getAttribute('data-media-cid')).toBe(IMAGE_CID)
    expect(figure.getAttribute('data-width-percent')).toBe('65')
    expect(figure.getAttribute('data-aspect-ratio')).toBe('4:3')
    expect(figure.querySelector('figcaption')?.textContent).toBe(presentation.caption)
    expect(figure.querySelector('img')?.getAttribute('src')).toBe(prepared.document.content![2].attrs?.src)
    expect(figure.querySelector('img')?.style.objectPosition).toBe('30% 70%')
    expect(figure.querySelector('img')?.style.transform).toBe('scale(1.5)')

    const reopened = new Editor({ extensions: projectExtensions(), content: html })
    try {
      expect(reopened.getJSON().content![0].attrs).toMatchObject(sectionHeading.attrs!)
      expect(reopened.getJSON().content!.find((node) => node.type === 'image')?.attrs).toMatchObject({
        ...presentation, mediaCid: IMAGE_CID,
      })
    } finally {
      reopened.destroy()
    }
  })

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

// a glb file starts with "glTF", version 2, then its length
function glbFile(name: string, version = 2) {
  const header = new DataView(new ArrayBuffer(12))
  header.setUint32(0, 0x46546c67, true)
  header.setUint32(4, version, true)
  header.setUint32(8, 12, true)
  return new File([header.buffer], name)
}

describe('adding media files', () => {
  let editor: Editor
  beforeEach(() => {
    editor = new Editor({ extensions: projectExtensions() })
  })
  afterEach(() => editor.destroy())

  const nodes = (type: string) => editor.getJSON().content!.filter((node) => node.type === type)

  it('adds an image at the cursor or at a position', async () => {
    editor.commands.setContent('<p>Before</p>')
    await insertMediaFile(editor, new File(['png'], 'photo.png', { type: 'image/png' }))
    expect(nodes('image')[0].attrs).toMatchObject({ src: 'data:image/png;base64,cG5n', alt: 'photo' })
    await insertMediaFile(editor, new File(['gif'], 'first.gif', { type: 'image/gif' }), 0)
    expect(editor.getJSON().content![0]).toMatchObject({ type: 'image', attrs: { alt: 'first' } })
  })

  it('adds a 3d model and shows it with model-viewer', async () => {
    await insertMediaFile(editor, glbFile('robot.glb'))
    const [model] = nodes('model3d')
    expect(model.attrs).toMatchObject({ src: expect.stringMatching(/^data:model\/gltf-binary;base64,/), alt: 'robot' })
    expect(editor.getHTML()).toContain('<model-viewer')
    const viewer = editor.view.dom.querySelector('model-viewer')!
    expect(viewer.getAttribute('src')).toBe(model.attrs!.src)
    // dragging spins the model rather than moving the block
    expect(viewer.dispatchEvent(new Event('dragstart', { cancelable: true }))).toBe(false)
  })

  it('refuses other files, big files, and broken models', async () => {
    const add = (file: File) => insertMediaFile(editor, file)
    await expect(add(new File(['x'], 'notes.txt', { type: 'text/plain' }))).rejects.toThrow('PNG, JPEG, WebP, GIF, or GLB')
    await expect(add(new File([new ArrayBuffer(MAX_IMAGE_SIZE + 1)], 'big.png', { type: 'image/png' }))).rejects.toThrow('1 MB')
    await expect(add(new File([new ArrayBuffer(MAX_MEDIA_SIZE + 1)], 'big.glb'))).rejects.toThrow('10 MB')
    await expect(add(glbFile('old.glb', 1))).rejects.toThrow('valid GLB')
    await expect(add(new File(['glTF'], 'short.glb'))).rejects.toThrow('valid GLB')
    expect(editor.isEmpty).toBe(true)
  })

  it('does nothing once the editor is gone', () => {
    editor.destroy()
    expect(() => insertMediaNode(editor, { type: 'image', attrs: { src: image, alt: '' } })).not.toThrow()
  })
})
