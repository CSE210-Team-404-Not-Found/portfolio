import { describe, expect, it } from 'vitest'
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
})
