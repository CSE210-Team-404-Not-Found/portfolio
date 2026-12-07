import { describe, expect, it } from 'vitest'
import type { JSONContent } from '@tiptap/core'
import { hasVisibleContent, joinProjectSections, splitHeroModel, splitProjectSections } from './sections.ts'

const paragraph: JSONContent = { type: 'paragraph', content: [{ type: 'text', text: 'Original description', marks: [{ type: 'bold' }] }] }

describe('section document compatibility', () => {
  it('keeps legacy prose and nested media unchanged through an edit/save cycle', () => {
    const original: JSONContent = {
      type: 'doc', content: [paragraph, { type: 'bulletList', content: [{ type: 'listItem', content: [paragraph] }] }],
    }
    const before = structuredClone(original)
    expect(joinProjectSections(splitProjectSections(original))).toEqual(original)
    expect(original).toEqual(before)
  })

  it('retains ordered sections, rich headings and media metadata when reordered', () => {
    const original: JSONContent = { type: 'doc', content: [
      { type: 'heading', attrs: { level: 2, sectionId: 'process', sectionLayout: 'text-left' }, content: [{ type: 'text', text: 'Process', marks: [{ type: 'italic' }] }] },
      paragraph,
      { type: 'image', attrs: { src: 'https://pds.example/photo', mediaCid: 'photo', widthPercent: 60, caption: 'Original sketch', aspectRatio: '1:1', focalX: 25 } },
      { type: 'heading', attrs: { level: 2, sectionId: 'result', sectionLayout: 'gallery' }, content: [{ type: 'text', text: 'Result' }] },
      paragraph,
    ] }
    const before = structuredClone(original)
    const sections = splitProjectSections(original)
    const saved = joinProjectSections([sections[1], sections[0]])
    expect(saved.content?.[0].content?.[0].text).toBe('Result')
    const reopened = splitProjectSections(saved)
    expect(reopened[1].heading?.content?.[0].marks).toEqual([{ type: 'italic' }])
    expect(reopened[1].layout).toBe('text-left')
    expect(reopened[1].content.content?.[1].attrs).toEqual(original.content?.[2].attrs)
    expect(original).toEqual(before)
  })

  it('omits empty placeholders but keeps media-only sections', () => {
    const sections = splitProjectSections({ type: 'doc', content: [] })
    sections.push({ id: 'empty', title: 'Not ready', layout: 'stacked', content: { type: 'doc', content: [ { type: 'paragraph' } ] } })
    sections.push({ id: 'model', title: 'Prototype', layout: 'stacked', content: { type: 'doc', content: [{ type: 'model3d', attrs: { src: 'model.glb' } }] } })
    const saved = joinProjectSections(sections)
    expect(JSON.stringify(saved)).not.toContain('Not ready')
    expect(hasVisibleContent(saved)).toBe(true)
    expect(saved.content).toHaveLength(2)
  })

  it('falls back to a readable stacked layout for unknown layouts', () => {
    const sections = splitProjectSections({ type: 'doc', content: [
      { type: 'heading', attrs: { level: 2, sectionLayout: 'unknown' }, content: [{ type: 'text', text: 'Notes' }] }, paragraph,
    ] })
    expect(sections[0].layout).toBe('stacked')
    expect(sections[0].content.content?.[0]).toEqual(paragraph)
  })

  it('features a model only without a cover and never changes the saved document', () => {
    const model = { type: 'model3d', attrs: { src: 'model.glb' } }
    const original = { type: 'doc', content: [paragraph, model, paragraph] }
    const before = structuredClone(original)
    expect(splitHeroModel(original, true)).toEqual({ document: original })
    const result = splitHeroModel(original, false)
    expect(result.hero).toEqual(model)
    expect(result.document.content).toEqual([paragraph, paragraph])
    expect(original).toEqual(before)
  })
})
