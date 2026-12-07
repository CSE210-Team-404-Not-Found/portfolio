import { describe, expect, it } from 'vitest'
import type { JSONContent } from '@tiptap/core'
import { documentToText } from './document-text.ts'
import { diffVersions, type ComparableProject } from './version-diff.ts'

const paragraph = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] })

function project(changes: Partial<ComparableProject> = {}): ComparableProject {
  return {
    title: 'Bike Map',
    summary: 'Bike racks around campus',
    document: { type: 'doc', content: [paragraph('First draft')] },
    thumbnailUrl: 'https://alice-pds.example/xrpc/com.atproto.sync.getBlob?did=did%3Aplc%3Aalice&cid=bafythumb',
    ...changes,
  }
}

describe('documentToText', () => {
  it('keeps the text of each block and labels media, without formatting or links', () => {
    const document = {
      type: 'doc',
      content: [
        { type: 'heading', content: [{ type: 'text', text: 'Intro' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'Bold', marks: [{ type: 'bold' }] }, { type: 'text', text: ' text' }] },
        { type: 'image', attrs: { src: 'https://pds.example/image', alt: 'Map' } },
        { type: 'bulletList', content: [{ type: 'listItem', content: [paragraph('One')] }] },
      ],
    }
    expect(documentToText(document)).toBe('Intro\n\nBold text\n\n[Image: Map]\n\nOne')
  })
})

describe('diffVersions', () => {
  it('finds nothing when the versions match, even on different servers', () => {
    const theirs = project({
      thumbnailUrl: 'https://bob-pds.example/xrpc/com.atproto.sync.getBlob?did=did%3Aplc%3Abob&cid=bafythumb',
    })
    expect(diffVersions(project(), theirs)).toEqual({ fields: [], thumbnailChanged: false })
  })

  it('marks the words that were added and removed', () => {
    const theirs = project({ summary: 'Bike racks around the city', document: { type: 'doc', content: [paragraph('First draft')] } })
    const { fields } = diffVersions(project(), theirs)

    expect(fields.map((field) => field.field)).toEqual(['Summary'])
    const removed = fields[0].parts.filter((part) => part.removed).map((part) => part.value.trim())
    const added = fields[0].parts.filter((part) => part.added).map((part) => part.value.trim())
    expect(removed).toEqual(['campus'])
    expect(added).toEqual(['the city'])
  })

  it('notices a changed description and thumbnail', () => {
    const theirs = project({
      document: { type: 'doc', content: [paragraph('Second draft')] },
      thumbnailUrl: 'https://alice-pds.example/xrpc/com.atproto.sync.getBlob?did=did%3Aplc%3Aalice&cid=bafynew',
    })
    const diff = diffVersions(project(), theirs)

    expect(diff.fields.map((field) => field.field)).toEqual(['Description'])
    expect(diff.thumbnailChanged).toBe(true)
  })

  const imageDocument = (attrs: Record<string, unknown> = {}): JSONContent => ({
    type: 'doc',
    content: [{ type: 'image', attrs: { src: 'https://alice-pds.example/photo', alt: 'Prototype', ...attrs } }],
  })

  it.each([
    { widthPercent: 50 },
    { align: 'left' },
    { aspectRatio: '16:9' },
    { focalX: 25, focalY: 75 },
    { zoom: 1.5 },
  ])('warns about an image presentation change even when its text stays the same: %j', (attrs) => {
    const mine = project({ document: imageDocument() })
    const theirs = project({ document: imageDocument(attrs) })
    expect(diffVersions(mine, theirs)).toEqual({ fields: [], thumbnailChanged: false, layoutChanged: true })
  })

  it('compares captions as readable description text', () => {
    const mine = project({ document: imageDocument({ caption: 'First prototype' }) })
    const theirs = project({ document: imageDocument({ caption: 'Final prototype' }) })
    const diff = diffVersions(mine, theirs)
    expect(diff.fields[0].field).toBe('Description')
    expect(diff.fields[0].parts.filter((part) => part.added).map((part) => part.value.trim())).toEqual(['Final'])
    expect(documentToText(theirs.document)).toBe('[Image: Prototype]\n\nFinal prototype')
  })

  it('keeps old media equivalent to explicit default settings and ignores rewritten blob references', () => {
    const mine = project({ document: imageDocument({ mediaCid: 'old-cid' }) })
    const theirs = project({
      document: imageDocument({
        src: 'https://bob-pds.example/photo', mediaCid: 'new-cid',
        widthPercent: 100, align: 'center', aspectRatio: 'original', focalX: 50, focalY: 50, zoom: 1, caption: '',
      }),
    })
    expect(diffVersions(mine, theirs)).toEqual({ fields: [], thumbnailChanged: false })
  })

  it('detects section layout changes without treating stable section IDs as content', () => {
    const section = (attrs: Record<string, unknown>): JSONContent => ({
      type: 'doc',
      content: [{ type: 'heading', attrs: { level: 2, ...attrs }, content: [{ type: 'text', text: 'Design' }] }, paragraph('Notes')],
    })
    const mine = project({ document: section({}) })
    expect(diffVersions(mine, project({ document: section({ sectionId: 'new-id', sectionLayout: 'stacked' }) }))).toEqual({
      fields: [], thumbnailChanged: false,
    })
    expect(diffVersions(mine, project({ document: section({ sectionLayout: 'text-left' }) })).layoutChanged).toBe(true)
  })

  it('shows reordered section content in the description diff', () => {
    const section = (title: string): JSONContent[] => [
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: title }] },
      paragraph(`${title} notes`),
    ]
    const mine = project({ document: { type: 'doc', content: [...section('Design'), ...section('Results')] } })
    const theirs = project({ document: { type: 'doc', content: [...section('Results'), ...section('Design')] } })
    expect(diffVersions(mine, theirs).fields.map((field) => field.field)).toEqual(['Description'])
  })

  it('detects model size and formatting-only changes without modifying either document', () => {
    const mine = project({ document: { type: 'doc', content: [paragraph('Notes'), { type: 'model3d', attrs: { src: 'https://alice.example/model' } }] } })
    const theirs = structuredClone(mine)
    theirs.document.content![0].content![0].marks = [{ type: 'bold' }]
    theirs.document.content![1].attrs = { src: 'https://bob.example/model', displaySize: 'large' }
    const before = JSON.stringify([mine, theirs])
    expect(diffVersions(mine, theirs)).toEqual({ fields: [], thumbnailChanged: false, layoutChanged: true })
    expect(JSON.stringify([mine, theirs])).toBe(before)
  })
})
