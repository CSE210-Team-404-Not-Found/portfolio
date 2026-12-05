import { describe, expect, it } from 'vitest'
import { compareEditCounts, incrementEditCount, mergeEditCounts } from './edit-counts.ts'

describe('incrementEditCount', () => {
  it('starts a count for someone who has not edited yet', () => {
    expect(incrementEditCount([{ did: 'did:plc:alice', count: 2 }], 'did:plc:bob')).toEqual([
      { did: 'did:plc:alice', count: 2 },
      { did: 'did:plc:bob', count: 1 },
    ])
  })

  it('adds one to their count and leaves the others alone', () => {
    const edits = [
      { did: 'did:plc:alice' as const, count: 2 },
      { did: 'did:plc:bob' as const, count: 1 },
    ]
    expect(incrementEditCount(edits, 'did:plc:alice')).toEqual([
      { did: 'did:plc:alice', count: 3 },
      { did: 'did:plc:bob', count: 1 },
    ])
  })
})

describe('compareEditCounts', () => {
  const alice2 = { did: 'did:plc:alice' as const, count: 2 }
  const alice3 = { did: 'did:plc:alice' as const, count: 3 }
  const bob1 = { did: 'did:plc:bob' as const, count: 1 }

  it('is up to date when the counts are the same', () => {
    expect(compareEditCounts([alice2, bob1], [alice2, bob1])).toBe('up-to-date')
  })

  it('is up to date when you have edits they are missing', () => {
    expect(compareEditCounts([alice3, bob1], [alice2])).toBe('up-to-date')
  })

  it('is behind when they have every edit you have, plus more', () => {
    expect(compareEditCounts([alice2], [alice2, bob1])).toBe('behind')
    expect(compareEditCounts([alice2], [alice3])).toBe('behind')
  })

  it('is diverged when you each have edits the other is missing', () => {
    expect(compareEditCounts([alice3], [alice2, bob1])).toBe('diverged')
  })
})

describe('mergeEditCounts', () => {
  it('keeps the highest count for each person, and anyone only one side has', () => {
    const mine = [
      { did: 'did:plc:alice' as const, count: 3 },
      { did: 'did:plc:bob' as const, count: 1 },
    ]
    const theirs = [
      { did: 'did:plc:alice' as const, count: 2 },
      { did: 'did:plc:carol' as const, count: 1 },
    ]
    const merged = mergeEditCounts(mine, theirs)
    expect(merged).toEqual([...mine, { did: 'did:plc:carol', count: 1 }])
    // both old copies are behind the result, so whoever still has one is offered the result
    expect(compareEditCounts(mine, merged)).toBe('behind')
    expect(compareEditCounts(theirs, merged)).toBe('behind')
  })
})
