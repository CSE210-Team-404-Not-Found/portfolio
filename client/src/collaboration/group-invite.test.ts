import { describe, expect, it } from 'vitest'
import {
  groupInviteSearch,
  groupMembersToAdd,
  isConnectingWithMe,
  isGroupOpen,
  readGroupInvite,
  savedGroupExpiry,
} from './group-invite.ts'

const BOB = 'did:plc:bob' as const
const CAROL = 'did:plc:carol' as const
const DAVE = 'did:plc:dave' as const
const NOW = new Date('2026-12-01T00:00:00.000Z')

describe('group invite links', () => {
  it('reads back the members and expiry it was made with', () => {
    const { group, expires } = groupInviteSearch([BOB, CAROL], NOW)

    expect(readGroupInvite(group, expires)).toEqual({ members: [BOB, CAROL], expiresAt: '2026-12-31T00:00:00.000Z' })
  })

  it("is null when the link has been changed or cut short", () => {
    expect(readGroupInvite(`${BOB},not-a-did`, '2026-12-31T00:00:00.000Z')).toBeNull()
    expect(readGroupInvite(BOB, undefined)).toBeNull()
    expect(readGroupInvite(BOB, 'soon')).toBeNull()
    expect(readGroupInvite(Array(51).fill(BOB).join(','), '2026-12-31T00:00:00.000Z')).toBeNull()
  })
})

describe('isGroupOpen', () => {
  it('is open until it expires', () => {
    expect(isGroupOpen({ expiresAt: '2026-12-02T00:00:00.000Z' }, NOW)).toBe(true)
    expect(isGroupOpen({ expiresAt: '2026-12-01T00:00:00.000Z' }, NOW)).toBe(false)
  })
})

describe('savedGroupExpiry', () => {
  it("keeps the link's expiry", () => {
    expect(savedGroupExpiry({ members: [BOB], expiresAt: '2026-12-10T00:00:00.000Z' }, NOW)).toBe(
      '2026-12-10T00:00:00.000Z',
    )
  })

  it('is never more than 30 days away, even if the link says later', () => {
    expect(savedGroupExpiry({ members: [BOB], expiresAt: '2027-06-01T00:00:00.000Z' }, NOW)).toBe(
      '2026-12-31T00:00:00.000Z',
    )
  })
})

describe('groupMembersToAdd', () => {
  it("leaves out members you've listed or skipped", () => {
    const group = { members: [BOB, CAROL, DAVE], expiresAt: '2026-12-31T00:00:00.000Z' as const, skipped: [DAVE] }
    const collaborators = [{ did: BOB, invitedAt: '2026-11-30T00:00:00.000Z' as const }]

    expect(groupMembersToAdd(group, collaborators)).toEqual([CAROL])
  })
})

describe('isConnectingWithMe', () => {
  const ME = BOB
  const theirCopy = (fields: object) => ({ $type: 'com.at-folio.project' as const, title: 'Map', summary: 'Racks', ...fields })
  const open = '2026-12-31T00:00:00.000Z' as const

  it("is false when they haven't joined", () => {
    expect(isConnectingWithMe(null, ME, NOW)).toBe(false)
  })

  it('is true when they list you', () => {
    const copy = theirCopy({ collaborators: [{ did: ME, invitedAt: '2026-11-30T00:00:00.000Z' }] })
    expect(isConnectingWithMe(copy, ME, NOW)).toBe(true)
  })

  it("is true when their open group names you, even though they don't list you yet", () => {
    expect(isConnectingWithMe(theirCopy({ group: { members: [ME, DAVE], expiresAt: open } }), ME, NOW)).toBe(true)
  })

  it('is false when they unticked you, their group expired, or it doesn\'t name you', () => {
    expect(isConnectingWithMe(theirCopy({ group: { members: [ME], expiresAt: open, skipped: [ME] } }), ME, NOW)).toBe(false)
    expect(isConnectingWithMe(theirCopy({ group: { members: [ME], expiresAt: '2026-11-01T00:00:00.000Z' } }), ME, NOW)).toBe(false)
    expect(isConnectingWithMe(theirCopy({ group: { members: [DAVE], expiresAt: open } }), ME, NOW)).toBe(false)
  })
})
