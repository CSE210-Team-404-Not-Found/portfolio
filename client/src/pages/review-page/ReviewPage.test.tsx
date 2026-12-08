import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Auth } from '../../auth/auth-context.ts'
import { renderAt } from '../../test/render-at.tsx'

// alice is reviewing carol's changes to their shared project
const ALICE = 'did:plc:alice'
const CAROL = 'did:plc:carol'
const DAVE = 'did:plc:dave'
const HANDLES: Record<string, string> = { [ALICE]: 'alice.test', [CAROL]: 'carol.test', [DAVE]: 'dave.test' }
const PDS = 'https://pds.example'

const MY_RKEY = '3lbalicecopya'
const THEIR_RKEY = '3lbcarolcopya'
const REVIEW_PATH = `/profile/alice.test/project/${MY_RKEY}/review/${encodeURIComponent(CAROL)}`
// any valid cids do, records and files use different kinds
const RECORD_CID = 'bafyreid3amaa7flxa6rj5a4k3hz4a5zpm6a5zo7taazvw7uxyixdxjeb7m'
const THUMB_CID = 'bafkreiaf53wc24eek2knhoujvwpbynfwwtmamj24hrr3qqsbuqfoiwi4uq'
const MY_JSON_CID = 'bafkreiacxulv6muxea3yz2b52vvbw2y7kki2mamc23cuwxqnd2gsjcrgpi'
const THEIR_JSON_CID = 'bafkreidbaxlmy5vpiabsl2knlcgoken6lp63w45ug7ofd3fehel5pjb6hu'
const UPLOADED_CIDS: Record<string, string> = {
  'application/json': THEIR_JSON_CID,
  'text/html': 'bafkreihf4i4vmc6bewra74vmd7vfbek3ygmn2t23kjloyrd2rjy6aajswm',
}

function blob(cid: string, mimeType: string) {
  return { $type: 'blob', ref: { $link: cid }, mimeType, size: 1 }
}

const paragraph = (text: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] })

// both copies share the thumbnail, carol changed the summary and the description
function copy<Changes extends object>(did: string, rkey: string, changes: Changes) {
  return {
    uri: `at://${did}/com.at-folio.project/${rkey}`,
    cid: RECORD_CID,
    value: {
      $type: 'com.at-folio.project',
      title: 'Bike Map',
      summary: 'Bike racks around campus',
      thumbnail: blob(THUMB_CID, 'image/png'),
      projectId: 'bike-map-id',
      ...changes,
    },
  }
}
const alicesCopy = copy(ALICE, MY_RKEY, {
  tiptapJson: blob(MY_JSON_CID, 'application/json'),
  edits: [{ did: ALICE, count: 1 }],
  collaborators: [{ did: CAROL, invitedAt: '2026-12-01T00:00:00.000Z' }],
})
const carolBehind = copy(CAROL, THEIR_RKEY, {
  summary: 'Bike racks around the city',
  tiptapJson: blob(THEIR_JSON_CID, 'application/json'),
  // alice's edit plus one of carol's
  edits: [
    { did: ALICE, count: 1 },
    { did: CAROL, count: 1 },
  ],
  collaborators: [{ did: ALICE, invitedAt: '2026-12-02T00:00:00.000Z' }],
})
// carol edited without alice's edit
const carolDiverged = { ...carolBehind, value: { ...carolBehind.value, edits: [{ did: CAROL, count: 1 }] } }

// writes go through the signed in session so fake that
const fetchHandler = vi.fn(async (path: string, init: RequestInit) => {
  if (path.startsWith('/xrpc/com.atproto.repo.getRecord')) return Response.json(alicesCopy)
  if (path.endsWith('uploadBlob')) {
    const type = (init.body as Blob).type
    return Response.json({ blob: blob(UPLOADED_CIDS[type], type) })
  }
  if (path.endsWith('putRecord')) return Response.json({ uri: alicesCopy.uri, cid: RECORD_CID })
  return Response.json({})
})
vi.mock('../../auth/oauth-client.ts', () => ({
  restoreOAuthSession: async (did: string) => ({ did, fetchHandler }),
}))

const signedInAsAlice: Auth = {
  status: 'signed-in',
  session: { did: ALICE, handle: 'alice.test' },
  signIn: async () => {},
  signOut: async () => {},
}

// fakes bluesky's getProfile, plc.directory and everyone's pds
// carolsCopy is carol's copy of the project, which each test picks
function mockServers(carolsCopy: unknown) {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = new URL(String(input instanceof Request ? input.url : input))
    const repo = url.searchParams.get('repo')
    if (url.pathname.endsWith('app.bsky.actor.getProfile')) {
      const actor = url.searchParams.get('actor')!
      const did = HANDLES[actor] ? actor : Object.keys(HANDLES).find((key) => HANDLES[key] === actor)!
      return Response.json({ did, handle: HANDLES[did] })
    }
    if (url.origin === 'https://plc.directory') {
      const service = [{ id: '#atproto_pds', type: 'AtprotoPersonalDataServer', serviceEndpoint: PDS }]
      return Response.json({ id: url.pathname.slice(1), service })
    }
    if (url.pathname.endsWith('com.atproto.repo.getRecord')) {
      return Response.json(repo === CAROL ? carolsCopy : alicesCopy)
    }
    if (url.pathname.endsWith('com.atproto.sync.getBlob')) {
      const cid = url.searchParams.get('cid')
      if (cid === MY_JSON_CID) return Response.json(paragraph('First draft'))
      if (cid === THEIR_JSON_CID) return Response.json(paragraph('Second draft'))
      return new Response('file')
    }
    if (url.pathname.endsWith('com.atproto.repo.listRecords')) {
      return Response.json({ records: repo === CAROL ? [carolsCopy] : [] })
    }
    return new Response('{}', { status: 404 })
  })
}

// what was sent for one kind of write
function sentTo(method: string) {
  const call = fetchHandler.mock.calls.find(([path]) => path.endsWith(method))
  return call && JSON.parse(String(call[1].body))
}

beforeEach(() => {
  fetchHandler.mockClear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('ReviewPage', () => {
  it('highlights the words that changed', async () => {
    mockServers(carolBehind)
    renderAt(REVIEW_PATH, signedInAsAlice)

    expect(await screen.findByRole('heading', { name: 'Changes from @carol.test' })).toBeInTheDocument()
    const added = screen.getAllByRole('insertion').map((part) => part.textContent?.trim())
    const removed = screen.getAllByRole('deletion').map((part) => part.textContent?.trim())
    // the first of each is in the explanation at the top
    expect(added).toEqual(['highlighted', 'the city', 'Second'])
    expect(removed).toEqual(['struck through', 'campus', 'First'])
    // the thumbnail is the same file, and the title didn't change
    expect(screen.queryByRole('heading', { name: 'Thumbnail' })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Title' })).toBeNull()
  })

  it('takes their changes, keeping your collaborator list and reusing files you have', async () => {
    mockServers(carolBehind)
    renderAt(REVIEW_PATH, signedInAsAlice)

    fireEvent.click(await screen.findByRole('button', { name: 'Take their changes' }))

    // back on the project once it's saved
    expect(await screen.findByRole('button', { name: 'Edit project' })).toBeInTheDocument()
    const put = sentTo('putRecord')
    expect(put).toMatchObject({ repo: ALICE, rkey: MY_RKEY })
    expect(put.record).toMatchObject({
      summary: 'Bike racks around the city',
      edits: carolBehind.value.edits,
      collaborators: alicesCopy.value.collaborators,
      thumbnail: { ref: { $link: THUMB_CID } },
    })
    // only the description was uploaded, the thumbnail was already in alice's copy
    const uploadedTypes = fetchHandler.mock.calls
      .filter(([path]) => path.endsWith('uploadBlob'))
      .map(([, init]) => (init.body as Blob).type)
    expect(uploadedTypes).toEqual(['application/json', 'text/html'])
  })

  it("doesn't copy the group invite they joined through", async () => {
    const group = { members: [ALICE], expiresAt: '2030-01-01T00:00:00.000Z' }
    mockServers({ ...carolBehind, value: { ...carolBehind.value, group } })
    renderAt(REVIEW_PATH, signedInAsAlice)

    fireEvent.click(await screen.findByRole('button', { name: 'Take their changes' }))

    await waitFor(() => expect(sentTo('putRecord')).toBeDefined())
    expect(sentTo('putRecord').record.group).toBeUndefined()
  })

  it('lets you keep yours when you both made changes', async () => {
    mockServers(carolDiverged)
    renderAt(REVIEW_PATH, signedInAsAlice)

    expect(await screen.findByRole('button', { name: 'Take theirs' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Keep mine' }))

    await waitFor(() => expect(sentTo('putRecord')).toBeDefined())
    const record = sentTo('putRecord').record
    // your content stays, with counts newer than both versions
    expect(record.summary).toBe('Bike racks around campus')
    expect(record.edits).toEqual([
      { did: ALICE, count: 1 },
      { did: CAROL, count: 1 },
    ])
  })

  it("doesn't review someone who isn't a collaborator", async () => {
    mockServers(carolBehind)
    renderAt(`/profile/alice.test/project/${MY_RKEY}/review/${encodeURIComponent(DAVE)}`, signedInAsAlice)

    expect(
      await screen.findByRole('heading', { name: "@dave.test isn't a collaborator on this project" }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Take/ })).toBeNull()
  })
})
