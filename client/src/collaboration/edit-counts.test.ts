import { describe, expect, it } from 'vitest'
import { incrementEditCount } from './edit-counts.ts'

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
