import type { DidString } from '@atproto/lex'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Auth } from '../../auth/auth-context.ts'
import { renderAt } from '../../test/render-at.tsx'

// alice invited bob, carol has joined alice, dave hasn't yet, eve was never invited
const ALICE = 'did:plc:alice'
const BOB = 'did:plc:bob'
const CAROL = 'did:plc:carol'
const DAVE = 'did:plc:dave'
const EVE = 'did:plc:eve'
const HANDLES: Record<string, string> = {
  [ALICE]: 'alice.test',
  [BOB]: 'bob.test',
  [CAROL]: 'carol.test',
  [DAVE]: 'dave.test',
  [EVE]: 'eve.test',
}
// alice and bob are on different servers, so copied media has to point somewhere new
const PDS_URLS: Record<string, string> = { [ALICE]: 'https://alice-pds.example' }
const OTHER_PDS = 'https://bob-pds.example'

const RKEY = '3lbrealbike2a'
const NEW_RKEY = '3lbnewcopyaaa'
// the link as Copy invite link makes it, with the colons in the did encoded
const INVITE_PATH = `/invite/${encodeURIComponent(ALICE)}/${RKEY}`
// any valid cids do, records and files use different kinds
const RECORD_CID = 'bafyreid3amaa7flxa6rj5a4k3hz4a5zpm6a5zo7taazvw7uxyixdxjeb7m'
const THUMB_CID = 'bafkreiaf53wc24eek2knhoujvwpbynfwwtmamj24hrr3qqsbuqfoiwi4uq'
const MEDIA_CID = 'bafkreidbaxlmy5vpiabsl2knlcgoken6lp63w45ug7ofd3fehel5pjb6hu'
const JSON_CID = 'bafkreiacxulv6muxea3yz2b52vvbw2y7kki2mamc23cuwxqnd2gsjcrgpi'
const HTML_CID = 'bafkreihf4i4vmc6bewra74vmd7vfbek3ygmn2t23kjloyrd2rjy6aajswm'
// files keep their cid when uploaded again, since it comes from their content
const UPLOADED_CIDS: Record<string, string> = {
  'image/png': THUMB_CID,
  'image/webp': MEDIA_CID,
  'application/json': JSON_CID,
  'text/html': HTML_CID,
}

function blob(cid: string, mimeType: string) {
  return { $type: 'blob', ref: { $link: cid }, mimeType, size: 1 }
}

const alicesProject = {
  uri: `at://${ALICE}/com.at-folio.project/${RKEY}`,
  cid: RECORD_CID,
  value: {
    $type: 'com.at-folio.project',
    title: 'Bike Map',
    summary: 'Bike racks around campus',
    thumbnail: blob(THUMB_CID, 'image/png'),
    media: [blob(MEDIA_CID, 'image/webp')],
    tiptapJson: blob(JSON_CID, 'application/json'),
    tiptapHtml: blob(HTML_CID, 'text/html'),
    descriptionFormat: 'tiptap-media-v1',
    projectId: 'bike-map-id',
    edits: [{ did: ALICE, count: 3 }],
    collaborators: [
      { did: BOB, invitedAt: '2026-12-01T00:00:00.000Z' },
      { did: CAROL, invitedAt: '2026-11-20T00:00:00.000Z' },
      { did: DAVE, invitedAt: '2026-12-02T00:00:00.000Z' },
    ],
  },
}

// the description alice saved, with an image on her pds
const savedDocument = {
  type: 'doc',
  content: [
    {
      type: 'image',
      attrs: {
        src: `https://alice-pds.example/xrpc/com.atproto.sync.getBlob?did=did%3Aplc%3Aalice&cid=${MEDIA_CID}`,
        alt: 'Map',
        mediaCid: MEDIA_CID,
      },
    },
  ],
}

// carol's copy lists alice back, so carol has joined alice
const carolsCopy = {
  uri: `at://${CAROL}/com.at-folio.project/3lbcarolcopya`,
  cid: RECORD_CID,
  value: { ...alicesProject.value, collaborators: [{ did: ALICE, invitedAt: '2026-11-21T00:00:00.000Z' }] },
}

// writes go through the signed in session so fake that
const fetchHandler = vi.fn(async (path: string, init: RequestInit) => {
  if (path.endsWith('uploadBlob')) {
    const type = (init.body as Blob).type
    return Response.json({ blob: blob(UPLOADED_CIDS[type], type) })
  }
  if (path.endsWith('createRecord')) {
    return Response.json({ uri: `at://${BOB}/com.at-folio.project/${NEW_RKEY}`, cid: RECORD_CID })
  }
  return Response.json({})
})
vi.mock('../../auth/oauth-client.ts', () => ({
  restoreOAuthSession: async (did: string) => ({ did, fetchHandler }),
}))

function signedInAs(did: DidString): Auth {
  return {
    status: 'signed-in',
    session: { did, handle: HANDLES[did] },
    signIn: async () => {},
    signOut: async () => {},
  }
}

// fakes bluesky's getProfile, plc.directory, and everyone's pds
// bobsProjects is what bob already has, empty unless he has accepted before
function mockServers(bobsProjects: unknown[] = []) {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = new URL(String(input instanceof Request ? input.url : input))
    if (url.pathname.endsWith('app.bsky.actor.getProfile')) {
      // looked up by did or by handle
      const actor = url.searchParams.get('actor')!
      const did = HANDLES[actor] ? actor : Object.keys(HANDLES).find((key) => HANDLES[key] === actor)!
      return Response.json({ did, handle: HANDLES[did] })
    }
    if (url.origin === 'https://plc.directory') {
      const did = url.pathname.slice(1)
      const service = [
        { id: '#atproto_pds', type: 'AtprotoPersonalDataServer', serviceEndpoint: PDS_URLS[did] ?? OTHER_PDS },
      ]
      return Response.json({ id: did, service })
    }
    if (url.pathname.endsWith('com.atproto.repo.getRecord')) return Response.json(alicesProject)
    if (url.pathname.endsWith('com.atproto.sync.getBlob')) {
      if (url.searchParams.get('cid') === JSON_CID) return Response.json(savedDocument)
      return new Response('file')
    }
    if (url.pathname.endsWith('com.atproto.repo.listRecords')) {
      const repo = url.searchParams.get('repo')
      const records = repo === CAROL ? [carolsCopy] : repo === BOB ? bobsProjects : []
      return Response.json({ records })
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

describe('InvitePage', () => {
  it('asks you to sign in first', async () => {
    mockServers()
    renderAt(INVITE_PATH)

    expect(await screen.findByRole('heading', { name: 'Sign in to accept this invite' })).toBeInTheDocument()
  })

  it("is a not-found page when the link's did isn't one", async () => {
    renderAt(`/invite/not-a-did/${RKEY}`)

    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument()
  })

  it("doesn't work for someone the inviter hasn't added", async () => {
    mockServers()
    renderAt(INVITE_PATH, signedInAs(EVE))

    expect(await screen.findByRole('heading', { name: "This invite isn't for you" })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull()
  })

  it('links to your copy if you already joined', async () => {
    mockServers([{ ...alicesProject, uri: `at://${BOB}/com.at-folio.project/${NEW_RKEY}` }])
    renderAt(INVITE_PATH, signedInAs(BOB))

    expect(await screen.findByRole('heading', { name: "You've already joined this project" })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open your copy' })).toHaveAttribute(
      'href',
      `/profile/bob.test/project/${NEW_RKEY}`,
    )
  })

  it('offers the inviter and their joined collaborators, all ticked', async () => {
    mockServers()
    renderAt(INVITE_PATH, signedInAs(BOB))

    expect(await screen.findByRole('heading', { level: 1, name: 'Bike Map' })).toBeInTheDocument()
    // the inviter is always on the list
    const alice = await screen.findByRole('checkbox', { name: /@alice\.test/ })
    expect(alice).toBeChecked()
    expect(alice).toBeDisabled()
    expect(await screen.findByRole('checkbox', { name: /@carol\.test/ })).toBeChecked()
    // dave hasn't joined alice, so he isn't offered
    expect(screen.queryByRole('checkbox', { name: /@dave\.test/ })).toBeNull()
  })

  it('copies the project and its files into your pds, then opens your copy', async () => {
    mockServers()
    renderAt(INVITE_PATH, signedInAs(BOB))

    await screen.findByRole('checkbox', { name: /@carol\.test/ })
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))

    // your own copy opens, so you can edit it
    expect(await screen.findByRole('button', { name: 'Edit project' })).toBeInTheDocument()
    const created = sentTo('createRecord')
    expect(created).toMatchObject({ repo: BOB, collection: 'com.at-folio.project' })
    expect(created.record).toMatchObject({
      title: 'Bike Map',
      // the same project, starting out level with alice's copy
      projectId: 'bike-map-id',
      edits: [{ did: ALICE, count: 3 }],
      thumbnail: { ref: { $link: THUMB_CID } },
      media: [{ ref: { $link: MEDIA_CID } }],
      collaborators: [
        { did: ALICE, invitedAt: expect.any(String) },
        { did: CAROL, invitedAt: expect.any(String) },
      ],
    })
    // the description is saved again so its image points at bob's pds instead of alice's
    const htmlUpload = fetchHandler.mock.calls.find(
      ([path, init]) => path.endsWith('uploadBlob') && (init.body as Blob).type === 'text/html',
    )!
    const html = await (htmlUpload[1].body as Blob).text()
    expect(html).toContain(OTHER_PDS)
    expect(html).not.toContain('alice-pds.example')
  })

  it('leaves out anyone you untick', async () => {
    mockServers()
    renderAt(INVITE_PATH, signedInAs(BOB))

    fireEvent.click(await screen.findByRole('checkbox', { name: /@carol\.test/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Accept' }))

    await waitFor(() => expect(sentTo('createRecord')).toBeDefined())
    expect(sentTo('createRecord').record.collaborators).toEqual([{ did: ALICE, invitedAt: expect.any(String) }])
  })

  describe('a group invite', () => {
    // alice's group invite names everyone, but eve isn't on alice's list
    function groupInvitePath(expires = '2030-01-01T00:00:00.000Z') {
      const group = encodeURIComponent([BOB, CAROL, DAVE, EVE].join(','))
      return `${INVITE_PATH}?group=${group}&expires=${encodeURIComponent(expires)}`
    }

    it('offers every member the inviter lists, with who has joined so far', async () => {
      mockServers()
      renderAt(groupInvitePath(), signedInAs(BOB))

      expect(await screen.findByRole('checkbox', { name: /@carol\.test\s*joined/ })).toBeChecked()
      // dave hasn't joined, but will be added once he does
      expect(screen.getByRole('checkbox', { name: /@dave\.test\s*hasn't joined yet/ })).toBeChecked()
      // nobody can join through alice's link unless she lists them
      expect(screen.queryByRole('checkbox', { name: /@eve\.test/ })).toBeNull()
    })

    it('saves the group with your copy, skipping anyone you untick', async () => {
      mockServers()
      renderAt(groupInvitePath(), signedInAs(BOB))

      fireEvent.click(await screen.findByRole('checkbox', { name: /@dave\.test\s*hasn't joined yet/ }))
      fireEvent.click(screen.getByRole('button', { name: 'Accept' }))

      await waitFor(() => expect(sentTo('createRecord')).toBeDefined())
      expect(sentTo('createRecord').record).toMatchObject({
        // only the people who have joined are listed now, the rest once they join
        collaborators: [
          { did: ALICE, invitedAt: expect.any(String) },
          { did: CAROL, invitedAt: expect.any(String) },
        ],
        group: { members: [CAROL, DAVE], expiresAt: expect.any(String), skipped: [DAVE] },
      })
    })

    it('says when it has expired', async () => {
      mockServers()
      renderAt(groupInvitePath('2020-01-01T00:00:00.000Z'), signedInAs(BOB))

      expect(await screen.findByRole('heading', { name: 'This invite has expired' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull()
    })

    it("isn't found when the link has been cut short", async () => {
      mockServers()
      renderAt(`${INVITE_PATH}?group=${encodeURIComponent(BOB)}`, signedInAs(BOB))

      expect(await screen.findByRole('heading', { name: 'Invite not found' })).toBeInTheDocument()
    })
  })

  it('writes nothing when you decline', async () => {
    mockServers()
    renderAt(INVITE_PATH, signedInAs(BOB))

    fireEvent.click(await screen.findByRole('button', { name: 'Decline' }))

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Accept' })).toBeNull())
    expect(fetchHandler).not.toHaveBeenCalled()
  })
})
