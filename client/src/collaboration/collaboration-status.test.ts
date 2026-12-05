import { describe, expect, it } from 'vitest'
import type { Main as ProjectRecord } from '../lexicons/com/at-folio/project.ts'
import { getCollaborationStatus, isInviteOld } from './collaboration-status.ts'

const ME = 'did:plc:alice' as const

describe('getCollaborationStatus', () => {
  it('is pending when they have no copy of the project', () => {
    expect(getCollaborationStatus(null, ME)).toBe('pending')
  })

  it("is pending when their copy doesn't list you", () => {
    const theirCopy: ProjectRecord = { $type: 'com.at-folio.project', title: 'Bike Map', summary: 'Racks' }
    expect(getCollaborationStatus(theirCopy, ME)).toBe('pending')
  })

  it('is joined when their copy lists you', () => {
    const theirCopy: ProjectRecord = {
      $type: 'com.at-folio.project',
      title: 'Bike Map',
      summary: 'Racks',
      collaborators: [{ did: ME, invitedAt: '2026-12-01T00:00:00.000Z' }],
    }
    expect(getCollaborationStatus(theirCopy, ME)).toBe('joined')
  })
})

describe('isInviteOld', () => {
  const now = new Date('2026-12-10T12:00:00.000Z')

  it('is false for an invite under 7 days old', () => {
    expect(isInviteOld('2026-12-04T12:00:01.000Z', now)).toBe(false)
  })

  it('is true for an invite 7 days old or more', () => {
    expect(isInviteOld('2026-12-03T12:00:00.000Z', now)).toBe(true)
  })
})
