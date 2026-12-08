import type { DidString } from '@atproto/lex'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Auth } from '../../auth/auth-context.ts'
import { renderAt } from '../../test/render-at.tsx'

const DID = 'did:plc:alice'
const PDS = 'https://pds.example.com'
// rkeys are tids
const RKEY = '3lbrealbike2a'
const NEW_RKEY = '3lbnewprojaaa'
const PROJECT_URI = `at://${DID}/com.at-folio.project/${RKEY}`
// any valid cids do, records and files use different kinds
const RECORD_CID = 'bafyreid3amaa7flxa6rj5a4k3hz4a5zpm6a5zo7taazvw7uxyixdxjeb7m'
const THUMB_CID = 'bafkreiaf53wc24eek2knhoujvwpbynfwwtmamj24hrr3qqsbuqfoiwi4uq'
const JSON_CID = 'bafkreiacxulv6muxea3yz2b52vvbw2y7kki2mamc23cuwxqnd2gsjcrgpi'
// what each upload gets back, by its content type
const UPLOADED_CIDS: Record<string, string> = {
  'application/json': 'bafkreidbaxlmy5vpiabsl2knlcgoken6lp63w45ug7ofd3fehel5pjb6hu',
  'text/html': 'bafkreihf4i4vmc6bewra74vmd7vfbek3ygmn2t23kjloyrd2rjy6aajswm',
}

// writes go through the signed in session so fake that
const fetchHandler = vi.fn(async (path: string, init: RequestInit) => {
  // saving reads what's there first
  if (path.startsWith('/xrpc/com.atproto.repo.getRecord')) return Response.json(savedProject)
  if (path.endsWith('uploadBlob')) {
    const type = (init.body as Blob).type
    const blob = { $type: 'blob', ref: { $link: UPLOADED_CIDS[type] }, mimeType: type, size: 1 }
    return Response.json({ blob })
  }
  if (path.endsWith('createRecord')) {
    return Response.json({ uri: `at://${DID}/com.at-folio.project/${NEW_RKEY}`, cid: RECORD_CID })
  }
  if (path.endsWith('putRecord')) return Response.json({ uri: PROJECT_URI, cid: RECORD_CID })
  return Response.json({})
})
vi.mock('../../auth/oauth-client.ts', () => ({
  restoreOAuthSession: async (did: string) => ({ did, fetchHandler }),
}))

function signedInAs(did: DidString): Auth {
  return {
    status: 'signed-in',
    session: { did, handle: 'alice.test' },
    signIn: async () => {},
    signOut: async () => {},
  }
}

// the json a saved description is stored as
const savedDocument = {
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'My contribution', marks: [{ type: 'bold' }] }] }],
}

const savedProject = {
  uri: PROJECT_URI,
  cid: RECORD_CID,
  value: {
    $type: 'com.at-folio.project',
    title: 'Bike Map',
    summary: 'Bike racks around campus',
    thumbnail: { $type: 'blob', ref: { $link: THUMB_CID }, mimeType: 'image/png', size: 1 },
    tiptapJson: { $type: 'blob', ref: { $link: JSON_CID }, mimeType: 'application/json', size: 1 },
    projectId: 'bike-map-id',
    edits: [{ did: 'did:plc:bob', count: 2 }],
    // something another app added, saving shouldn't drop it
    tags: ['maps'],
  },
}

// people alice works with
const BOB = 'did:plc:bob'
const CAROL = 'did:plc:carol'
const DAVE = 'did:plc:dave'
const HANDLES: Record<string, string> = { [BOB]: 'bob.test', [CAROL]: 'carol.test', [DAVE]: 'dave.test' }

// carol has her own copy of the project that lists alice back, so she has joined
const carolsCopy = {
  uri: `at://${CAROL}/com.at-folio.project/${RKEY}`,
  cid: RECORD_CID,
  value: {
    $type: 'com.at-folio.project',
    title: 'Bike Map',
    summary: 'Bike racks around campus',
    projectId: 'bike-map-id',
    collaborators: [{ did: DID, invitedAt: '2026-12-09T00:00:00.000Z' }],
  },
}

// the owner's collaborator list, since joined people are also credited under the title
async function collaboratorsSection() {
  return within(await screen.findByRole('region', { name: 'Collaborators' }))
}

// fakes bluesky's getProfile plus plc.directory and their pds
// getRecord gets whatever status and body the test passes in
// carolsRecord is carol's copy of the project, which tests change to give her other edits
function mockServers(recordStatus: number, recordBody: unknown, carolsRecord: unknown = carolsCopy) {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input instanceof Request ? input.url : input)
    if (url.includes('app.bsky.actor.getProfile')) {
      const actor = new URL(url).searchParams.get('actor')!
      if (HANDLES[actor]) return Response.json({ did: actor, handle: HANDLES[actor] }, { status: 200 })
      return Response.json({ did: DID, handle: 'alice.test' }, { status: 200 })
    }
    if (url.includes('app.bsky.actor.searchActorsTypeahead')) {
      // alice shows up in her own search, but she can't add herself
      const actors = [
        { did: DID, handle: 'alice.test' },
        { did: DAVE, handle: 'dave.test', displayName: 'Dave' },
      ]
      return Response.json({ actors }, { status: 200 })
    }
    if (url.startsWith('https://plc.directory/')) {
      const service = [
        { id: '#atproto_pds', type: 'AtprotoPersonalDataServer', serviceEndpoint: PDS },
      ]
      return Response.json({ id: DID, service }, { status: 200 })
    }
    if (url.includes('com.atproto.repo.getRecord')) {
      return Response.json(recordBody, { status: recordStatus })
    }
    if (url.includes('com.atproto.sync.getBlob') && url.includes(JSON_CID)) {
      return Response.json(savedDocument, { status: 200 })
    }
    if (url.includes('com.atproto.repo.listRecords')) {
      const records = url.includes(`repo=${encodeURIComponent(CAROL)}`) ? [carolsRecord] : []
      return Response.json({ records }, { status: 200 })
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

describe('ProjectPage', () => {
  it('shows the project title and a link back to the profile', async () => {
    mockServers(200, savedProject)
    renderAt(`/profile/alice.test/project/${RKEY}`)

    expect(await screen.findByRole('heading', { level: 1, name: 'Bike Map' })).toBeInTheDocument()
    expect(screen.getByText('Bike racks around campus')).toBeInTheDocument()
    expect(document.title).toBe('Bike Map · @alice.test · ATFolio')
    // visitors are told whose project it is
    expect(await screen.findByRole('link', { name: '@alice.test' })).toHaveAttribute('href', '/profile/alice.test')
    // the description shows without having to edit
    expect(screen.getByText('My contribution').tagName).toBe('STRONG')
    expect(screen.queryByRole('textbox', { name: 'Description' })).toBeNull()
    expect(screen.getByRole('link', { name: /Back to @alice\.test/ })).toHaveAttribute(
      'href',
      '/profile/alice.test',
    )
    // not their project so no editing, and their collaborator list is private
    expect(screen.queryByRole('button', { name: 'Edit project' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Share' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Collaborators' })).toBeNull()
    // anyone can look at the record itself
    expect(screen.getByRole('link', { name: /View on PDSls/ })).toHaveAttribute(
      'href',
      `https://pdsls.dev/at://${DID}/com.at-folio.project/${RKEY}`,
    )
  })

  it('says so when the project does not exist', async () => {
    // what the pds sends for a record that isn't there
    mockServers(400, { error: 'RecordNotFound' })
    renderAt('/profile/alice.test/project/nothinghere')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Project not found' }),
    ).toBeInTheDocument()
    expect(document.title).toBe('Project not found · ATFolio')
  })

  it('lets the owner edit the project and saves it to their pds', async () => {
    mockServers(200, savedProject)
    renderAt(`/profile/alice.test/project/${RKEY}`, signedInAs(DID))

    fireEvent.click(await screen.findByRole('button', { name: 'Edit project' }))
    expect(await screen.findByLabelText('Title')).toHaveValue('Bike Map')
    expect(screen.getByText('My contribution').tagName).toBe('STRONG')
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: '  Bike Map 2  ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    // back to the project once it's saved
    expect(await screen.findByRole('button', { name: 'Edit project' })).toBeInTheDocument()
    const put = sentTo('putRecord')
    expect(put).toMatchObject({ repo: DID, collection: 'com.at-folio.project', rkey: RKEY })
    expect(put.record).toMatchObject({
      title: 'Bike Map 2',
      summary: 'Bike racks around campus',
      descriptionFormat: 'tiptap-media-v1',
      // the thumbnail wasn't changed so it isn't uploaded again
      thumbnail: savedProject.value.thumbnail,
      tiptapJson: { ref: { $link: UPLOADED_CIDS['application/json'] } },
      tiptapHtml: { ref: { $link: UPLOADED_CIDS['text/html'] } },
      tags: ['maps'],
      // same project, one more edit by alice
      projectId: 'bike-map-id',
      edits: [
        { did: 'did:plc:bob', count: 2 },
        { did: DID, count: 1 },
      ],
    })
    const htmlUpload = fetchHandler.mock.calls.find(
      ([path, init]) => path.endsWith('uploadBlob') && init.body instanceof Blob && init.body.type === 'text/html',
    )!
    expect(await (htmlUpload[1].body as Blob).text()).toBe('<p><strong>My contribution</strong></p>')
  })

  it('checks the description length before uploading anything', async () => {
    mockServers(200, savedProject)
    renderAt(`/profile/alice.test/project/${RKEY}`, signedInAs(DID))

    fireEvent.click(await screen.findByRole('button', { name: 'Edit project' }))
    const description = await screen.findByRole('textbox', { name: 'Description' })
    description.innerHTML = `<p>${'a'.repeat(20_001)}</p>`
    fireEvent.input(description)
    await waitFor(() => expect(description).toHaveTextContent('a'.repeat(20_001)))
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('20,000 characters')
    expect(fetchHandler).not.toHaveBeenCalled()
  })

  it('deletes the project and goes back to the profile', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    mockServers(200, savedProject)
    renderAt(`/profile/alice.test/project/${RKEY}`, signedInAs(DID))

    fireEvent.click(await screen.findByRole('button', { name: 'Edit project' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Delete project' }))

    expect(await screen.findByRole('heading', { name: 'Selected work' })).toBeInTheDocument()
    expect(sentTo('deleteRecord')).toEqual({
      repo: DID,
      collection: 'com.at-folio.project',
      rkey: RKEY,
    })
  })
})

describe('Collaborators', () => {
  // bob was invited 9 days ago and hasn't joined, carol has
  const projectWithCollaborators = {
    ...savedProject,
    value: {
      ...savedProject.value,
      collaborators: [
        { did: BOB, invitedAt: '2026-12-01T00:00:00.000Z' },
        { did: CAROL, invitedAt: '2026-12-09T00:00:00.000Z' },
      ],
    },
  }

  beforeEach(() => {
    // only the date is faked so the requests still run
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-10T00:00:00.000Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows who has joined and points out invites over a week old', async () => {
    mockServers(200, projectWithCollaborators)
    renderAt(`/profile/alice.test/project/${RKEY}`, signedInAs(DID))

    const section = await collaboratorsSection()
    const bob = (await section.findByText('@bob.test')).closest('li')!
    expect(await within(bob).findByText('Pending for over a week')).toBeInTheDocument()
    const carol = section.getByText('@carol.test').closest('li')!
    expect(await within(carol).findByText('Joined')).toBeInTheDocument()
    // carol has no edits alice is missing
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it("tells you which joined collaborators have changes you don't, and closes", async () => {
    // carol has alice's edits plus one of her own
    const carolAhead = {
      ...carolsCopy,
      value: { ...carolsCopy.value, edits: [...savedProject.value.edits, { did: CAROL, count: 1 }] },
    }
    mockServers(200, projectWithCollaborators, carolAhead)
    renderAt(`/profile/alice.test/project/${RKEY}`, signedInAs(DID))

    const dialog = await screen.findByRole('dialog', { name: 'Collaborators made changes' })
    expect(await within(dialog).findByText('@carol.test')).toBeInTheDocument()
    expect(within(dialog).getByRole('link', { name: "Review @carol.test's changes" })).toHaveAttribute(
      'href',
      `/profile/alice.test/project/${RKEY}/review/${encodeURIComponent(CAROL)}`,
    )
    expect(within(dialog).queryByText('You both made changes')).toBeNull()
    // bob hasn't joined, so he's never offered
    expect(within(dialog).queryByText(/bob/)).toBeNull()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Close dialog' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('points out when you both made changes', async () => {
    // carol edited, but doesn't have bob's edits that alice's copy has
    const carolDiverged = { ...carolsCopy, value: { ...carolsCopy.value, edits: [{ did: CAROL, count: 1 }] } }
    mockServers(200, projectWithCollaborators, carolDiverged)
    renderAt(`/profile/alice.test/project/${RKEY}`, signedInAs(DID))

    const dialog = await screen.findByRole('dialog', { name: 'Collaborators made changes' })
    expect(await within(dialog).findByText('You both made changes')).toBeInTheDocument()
  })

  it('credits only people who list the owner back, for anyone viewing', async () => {
    mockServers(200, projectWithCollaborators)
    renderAt(`/profile/alice.test/project/${RKEY}`)

    expect(await screen.findByRole('link', { name: '@carol.test' })).toHaveAttribute('href', '/profile/carol.test')
    // bob is on alice's list but hasn't listed her back
    expect(screen.queryByText(/bob/)).toBeNull()
  })

  it('copies an invite link for people who have not joined yet', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    mockServers(200, projectWithCollaborators)
    renderAt(`/profile/alice.test/project/${RKEY}`, signedInAs(DID))

    const section = await collaboratorsSection()
    const bob = (await section.findByText('@bob.test')).closest('li')!
    fireEvent.click(await within(bob).findByRole('button', { name: 'Copy invite link' }))

    // the router encodes the colons in the did
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/invite/${encodeURIComponent(DID)}/${RKEY}`)
    expect(await within(bob).findByRole('button', { name: 'Copied' })).toBeInTheDocument()
    // carol has joined, so she doesn't need a link
    const carol = section.getByText('@carol.test').closest('li')!
    await within(carol).findByText('Joined')
    expect(within(carol).queryByRole('button', { name: 'Copy invite link' })).toBeNull()
  })

  it('adds someone found by searching, without counting it as an edit', async () => {
    mockServers(200, projectWithCollaborators)
    renderAt(`/profile/alice.test/project/${RKEY}`, signedInAs(DID))

    fireEvent.change(await screen.findByLabelText('Add a collaborator'), { target: { value: 'da' } })
    const dave = await screen.findByRole('button', { name: /@dave\.test/ })
    // alice is left out of her own results
    expect(screen.queryByRole('button', { name: /@alice\.test/ })).toBeNull()
    fireEvent.click(dave)

    await waitFor(() => expect(sentTo('putRecord')).toBeDefined())
    expect(sentTo('putRecord').record).toMatchObject({
      projectId: 'bike-map-id',
      edits: savedProject.value.edits,
      collaborators: [
        ...projectWithCollaborators.value.collaborators,
        { did: DAVE, invitedAt: '2026-12-10T00:00:00.000Z' },
      ],
    })
  })

  it('removes someone from the list', async () => {
    mockServers(200, projectWithCollaborators)
    renderAt(`/profile/alice.test/project/${RKEY}`, signedInAs(DID))

    fireEvent.click(await screen.findByRole('button', { name: 'Remove @bob.test' }))

    await waitFor(() => expect(sentTo('putRecord')).toBeDefined())
    expect(sentTo('putRecord').record.collaborators).toEqual([
      { did: CAROL, invitedAt: '2026-12-09T00:00:00.000Z' },
    ])
  })
})

describe('Group invites', () => {
  // alice joined bob's group invite, which also named carol and dave
  function joinedGroup(collaborators: { did: string; invitedAt: string }[], members: string[]) {
    return {
      ...savedProject,
      value: { ...savedProject.value, collaborators, group: { members, expiresAt: '2026-12-20T00:00:00.000Z' } },
    }
  }
  const listsBob = [{ did: BOB, invitedAt: '2026-12-01T00:00:00.000Z' }]

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-10T00:00:00.000Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('adds members who joined after you, and drops the group once everyone has', async () => {
    // carol joined after alice, so carol lists alice but alice doesn't list carol yet
    mockServers(200, joinedGroup(listsBob, [CAROL]))
    renderAt(`/profile/alice.test/project/${RKEY}`, signedInAs(DID))

    await waitFor(() => expect(sentTo('putRecord')).toBeDefined())
    const saved = sentTo('putRecord').record
    expect(saved.collaborators).toEqual([...listsBob, { did: CAROL, invitedAt: '2026-12-10T00:00:00.000Z' }])
    expect(saved.group).toBeUndefined()
  })

  it("adds someone who joined at the same time, before they list you", async () => {
    // carol didn't see alice had joined, so she doesn't list her, but her group names alice
    const carolJoinedToo = {
      ...carolsCopy,
      value: {
        ...carolsCopy.value,
        collaborators: listsBob,
        group: { members: [DID], expiresAt: '2026-12-20T00:00:00.000Z' },
      },
    }
    mockServers(200, joinedGroup(listsBob, [CAROL]), carolJoinedToo)
    renderAt(`/profile/alice.test/project/${RKEY}`, signedInAs(DID))

    await waitFor(() => expect(sentTo('putRecord')).toBeDefined())
    expect(sentTo('putRecord').record.collaborators).toEqual([
      ...listsBob,
      { did: CAROL, invitedAt: '2026-12-10T00:00:00.000Z' },
    ])
  })

  it("keeps the group while someone in it hasn't joined", async () => {
    mockServers(200, joinedGroup(listsBob, [CAROL, DAVE]))
    renderAt(`/profile/alice.test/project/${RKEY}`, signedInAs(DID))

    await waitFor(() => expect(sentTo('putRecord')).toBeDefined())
    const saved = sentTo('putRecord').record
    expect(saved.collaborators).toEqual([...listsBob, { did: CAROL, invitedAt: '2026-12-10T00:00:00.000Z' }])
    expect(saved.group).toEqual({ members: [CAROL, DAVE], expiresAt: '2026-12-20T00:00:00.000Z' })
  })

  it("drops an expired group without adding anyone", async () => {
    vi.setSystemTime(new Date('2026-12-21T00:00:00.000Z'))
    mockServers(200, joinedGroup(listsBob, [CAROL]))
    renderAt(`/profile/alice.test/project/${RKEY}`, signedInAs(DID))

    await waitFor(() => expect(sentTo('putRecord')).toBeDefined())
    expect(sentTo('putRecord').record.collaborators).toEqual(listsBob)
    expect(sentTo('putRecord').record.group).toBeUndefined()
  })

  it("skips someone you remove, so the group doesn't add them back", async () => {
    // dave hasn't joined, so nothing is saved until alice removes carol
    const listsCarol = [...listsBob, { did: CAROL, invitedAt: '2026-12-02T00:00:00.000Z' }]
    mockServers(200, joinedGroup(listsCarol, [CAROL, DAVE]))
    renderAt(`/profile/alice.test/project/${RKEY}`, signedInAs(DID))

    fireEvent.click(await screen.findByRole('button', { name: 'Remove @carol.test' }))

    await waitFor(() => expect(sentTo('putRecord')).toBeDefined())
    expect(sentTo('putRecord').record).toMatchObject({
      collaborators: listsBob,
      group: { members: [CAROL, DAVE], skipped: [CAROL] },
    })
  })

  it('adds the people you pick and gives you one link for all of them', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    mockServers(200, savedProject)
    renderAt(`/profile/alice.test/project/${RKEY}`, signedInAs(DID))

    fireEvent.click(await screen.findByRole('button', { name: 'Invite a group' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Invite a group' }))
    fireEvent.change(dialog.getByLabelText('Add someone'), { target: { value: 'da' } })
    fireEvent.click(await dialog.findByRole('button', { name: /@dave\.test/ }))
    expect(await dialog.findByText('@dave.test')).toBeInTheDocument()
    fireEvent.click(dialog.getByRole('button', { name: 'Create invite link' }))

    fireEvent.click(await dialog.findByRole('button', { name: 'Copy link' }))
    expect(sentTo('putRecord').record.collaborators).toEqual([{ did: DAVE, invitedAt: '2026-12-10T00:00:00.000Z' }])
    const link = new URL(writeText.mock.calls[0][0])
    expect(link.pathname).toBe(`/invite/${encodeURIComponent(DID)}/${RKEY}`)
    expect(link.searchParams.get('group')).toBe(DAVE)
    expect(link.searchParams.get('expires')).toBe('2027-01-09T00:00:00.000Z')
  })
})

describe('NewProjectPage', () => {
  it('creates a project and opens it', async () => {
    mockServers(200, savedProject)
    renderAt('/profile/alice.test/project/new', signedInAs(DID))

    fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'Study Bot' } })
    fireEvent.change(screen.getByLabelText('Summary'), { target: { value: 'Pairs up classmates' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create project' }))

    // the new project's page loads whatever getRecord sends back
    expect(await screen.findByRole('button', { name: 'Edit project' })).toBeInTheDocument()
    expect(sentTo('createRecord')).toMatchObject({
      repo: DID,
      collection: 'com.at-folio.project',
      record: { title: 'Study Bot', summary: 'Pairs up classmates' },
    })
    const created = sentTo('createRecord').record
    expect(created).not.toHaveProperty('thumbnail')
    // a new project gets its own id and counts the first edit
    expect(created.projectId).toEqual(expect.any(String))
    expect(created.projectId).not.toBe('bike-map-id')
    expect(created.edits).toEqual([{ did: DID, count: 1 }])
  })

  it('only lets you add projects to your own profile', async () => {
    mockServers(200, savedProject)
    renderAt('/profile/alice.test/project/new')

    expect(await screen.findByText('Sign in as @alice.test to add a project here.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Title')).toBeNull()
  })
})
