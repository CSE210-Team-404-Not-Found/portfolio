import type { DidString } from '@atproto/lex'
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Auth } from '../../auth/auth-context.ts'
import { renderAt } from '../../test/render-at.tsx'

// a record's cid, any valid one does
const CID = 'bafyreid3amaa7flxa6rj5a4k3hz4a5zpm6a5zo7taazvw7uxyixdxjeb7m'

// saving goes through the signed in session so fake that too
// whatever gets saved is what getRecord sends back after
let savedPortfolio: unknown = null
const sessionFetch = vi.fn(async (path: string, init: RequestInit) => {
  // saving reads what's there first
  if (path.startsWith('/xrpc/com.atproto.repo.getRecord')) {
    if (!savedPortfolio) return Response.json({ error: 'RecordNotFound' }, { status: 400 })
    return Response.json(savedPortfolio)
  }
  const uri = `at://${DID}/com.at-folio.profile/self`
  savedPortfolio = { uri, cid: CID, value: JSON.parse(String(init.body)).record }
  return Response.json({ uri, cid: CID })
})
vi.mock('../../auth/oauth-client.ts', () => ({
  restoreOAuthSession: async (did: string) => ({ did, fetchHandler: sessionFetch }),
}))

function signedInAs(did: DidString): Auth {
  return {
    status: 'signed-in',
    session: { did, handle: 'someone.test' },
    signIn: async () => {},
    signOut: async () => {},
  }
}

const DID = 'did:plc:alice'
const PDS = 'https://pds.example.com'

// a project record like the ones on someone's pds
function projectRecord(rkey: string, title: string, summary: string) {
  return {
    uri: `at://${DID}/com.at-folio.project/${rkey}`,
    cid: CID,
    value: { $type: 'com.at-folio.project', title, summary },
  }
}

const twoProjects = [
  projectRecord('3lbreal01', 'Bike Map', 'Bike racks around campus'),
  projectRecord('3lbreal02', 'Study Bot', 'Pairs up classmates before exams'),
]

// fakes bluesky's getProfile plus plc.directory and their pds so the tests don't hit the internet
// projects are what listRecords sends back
function mockProfileResponse(
  status: number,
  body: unknown,
  projects: unknown[] = twoProjects,
  projectsStatus = 200,
  portfolio: unknown = null,
) {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = String(input instanceof Request ? input.url : input)
    if (url.includes('app.bsky.actor.getProfile')) {
      return Response.json(body, { status })
    }
    if (url.startsWith('https://plc.directory/')) {
      const service = [
        { id: '#atproto_pds', type: 'AtprotoPersonalDataServer', serviceEndpoint: PDS },
      ]
      return Response.json({ id: DID, service }, { status: 200 })
    }
    if (url.includes('com.atproto.repo.getRecord')) {
      const record = portfolio ?? savedPortfolio
      // null means they haven't made a portfolio profile so the pds says it isn't there
      if (!record) return Response.json({ error: 'RecordNotFound' }, { status: 400 })
      return Response.json(record, { status: 200 })
    }
    if (url.includes('com.atproto.repo.listRecords')) {
      return Response.json({ records: projects }, { status: projectsStatus })
    }
    return new Response('{}', { status: 404 })
  })
}

afterEach(() => {
  vi.restoreAllMocks()
  sessionFetch.mockClear()
  savedPortfolio = null
})

describe('ProfilePage', () => {
  it('shows the name, and names the tab after it', async () => {
    mockProfileResponse(200, { did: DID, handle: 'alice.test', displayName: 'Alice' })
    renderAt('/profile/alice.test')

    expect(await screen.findByRole('heading', { level: 1, name: 'Alice' })).toBeInTheDocument()
  })

  it('uses the handle as the name when there is no display name', async () => {
    mockProfileResponse(200, { did: DID, handle: 'alice.test' })
    renderAt('/profile/alice.test')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'alice.test' }),
    ).toBeInTheDocument()
  })

  it('shows the name, job title and intro from their portfolio profile', async () => {
    const portfolio = {
      uri: `at://${DID}/com.at-folio.profile/self`,
      cid: CID,
      value: {
        $type: 'com.at-folio.profile',
        fullName: 'Alice Smith',
        jobTitle: 'Student developer',
        description: 'I make things',
      },
    }
    mockProfileResponse(
      200,
      { did: DID, handle: 'alice.test', displayName: 'Alice', description: 'bluesky bio' },
      twoProjects,
      200,
      portfolio,
    )
    renderAt('/profile/alice.test')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Alice Smith' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Student developer')).toBeInTheDocument()
    expect(screen.getByText('I make things')).toBeInTheDocument()
    // their portfolio intro wins over the bluesky bio
    expect(screen.queryByText('bluesky bio')).not.toBeInTheDocument()
  })

  it('shows the extra things they filled in', async () => {
    const portfolio = {
      uri: `at://${DID}/com.at-folio.profile/self`,
      cid: CID,
      value: {
        $type: 'com.at-folio.profile',
        fullName: 'Alice Smith',
        headline: 'Curiosity, in many forms.',
        tagline: 'I like bikes',
        availability: 'Open for work',
        location: 'San Diego',
        openTo: 'internships',
        email: 'alice@example.com',
        links: [{ label: 'LinkedIn', url: 'https://linkedin.com/in/alice' }],
        workSubtitle: 'Some stuff I made',
      },
    }
    mockProfileResponse(200, { did: DID, handle: 'alice.test' }, twoProjects, 200, portfolio)
    renderAt('/profile/alice.test')

    // the headline takes the name's place and the name moves to the top bar
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Curiosity, in many forms.' }),
    ).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Portfolio sections' })
    expect(within(nav).getByText('Alice Smith')).toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: /View on PDSls/ })).toHaveAttribute(
      'href',
      `https://pdsls.dev/at://${DID}/com.at-folio.profile/self`,
    )
    expect(screen.getByText('I like bikes')).toBeInTheDocument()
    expect(screen.getByText('Open for work')).toBeInTheDocument()
    expect(screen.getByText('Based in San Diego. Open to internships.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /LinkedIn/ })).toHaveAttribute(
      'href',
      'https://linkedin.com/in/alice',
    )
    expect(screen.getByText('Some stuff I made')).toBeInTheDocument()

    // with an email, the closing button offers both email and bluesky
    const closing = screen.getByRole('region', { name: 'Get in touch' })
    expect(within(closing).getByRole('link', { name: 'Email ↗' })).toHaveAttribute(
      'href',
      'mailto:alice@example.com',
    )
    expect(within(closing).getByRole('link', { name: 'Say hi on Bluesky ↗' })).toHaveAttribute(
      'href',
      'https://bsky.app/profile/alice.test',
    )
  })

  it('uses their bluesky bio when they have no portfolio profile', async () => {
    mockProfileResponse(200, {
      did: DID,
      handle: 'alice.test',
      displayName: 'Alice',
      description: 'bluesky bio',
    })
    renderAt('/profile/alice.test')

    expect(await screen.findByText('bluesky bio')).toBeInTheDocument()
    // no email, so the closing button only offers bluesky
    const closing = screen.getByRole('region', { name: 'Get in touch' })
    expect(within(closing).getAllByRole('link')).toHaveLength(1)
    expect(within(closing).getByRole('link', { name: 'Say hi on Bluesky ↗' })).toBeInTheDocument()
  })

  it('has a top bar with their name and a footer', async () => {
    mockProfileResponse(200, { did: DID, handle: 'alice.test', displayName: 'Alice' })
    renderAt('/profile/alice.test')

    const nav = await screen.findByRole('navigation', { name: 'Portfolio sections' })
    expect(within(nav).getByText('Alice')).toBeInTheDocument()
    // no portfolio profile saved, so no record to link to
    expect(within(nav).queryByRole('link')).not.toBeInTheDocument()

    expect(screen.getByText(`© ${new Date().getFullYear()} Alice`)).toBeInTheDocument()
    expect(screen.getByText('Made with ATFolio')).toBeInTheDocument()
  })

  it('shows project cards from their pds that link to each project', async () => {
    mockProfileResponse(200, { did: DID, handle: 'alice.test', displayName: 'Alice' })
    renderAt('/profile/alice.test')

    expect(await screen.findByRole('heading', { name: 'Bike Map' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Bike racks around campus/ })).toHaveAttribute(
      'href',
      '/profile/alice.test/project/3lbreal01',
    )
  })

  it('says no projects yet when they have none', async () => {
    mockProfileResponse(200, { did: DID, handle: 'alice.test', displayName: 'Alice' }, [])
    renderAt('/profile/alice.test')

    expect(await screen.findByText('No projects yet.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Add your first project' })).toBeNull()
  })

  it('invites you to add your first project and set up your profile on your own empty page', async () => {
    mockProfileResponse(200, { did: DID, handle: 'alice.test', displayName: 'Alice' }, [])
    renderAt('/profile/alice.test', signedInAs(DID))

    expect(await screen.findByRole('link', { name: 'Add your first project' })).toHaveAttribute(
      'href',
      '/profile/alice.test/project/new',
    )
    expect(screen.getByText('Add a headline and an intro so visitors know what you do.')).toBeInTheDocument()
  })

  it('still shows the profile when the projects fail to load', async () => {
    mockProfileResponse(200, { did: DID, handle: 'alice.test', displayName: 'Alice' }, [], 500)
    renderAt('/profile/alice.test')

    expect(await screen.findByText("Couldn't load projects.")).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Alice' })).toBeInTheDocument()
  })

  it('only shows edit profile on your own page', async () => {
    mockProfileResponse(200, { did: DID, handle: 'alice.test', displayName: 'Alice' })
    renderAt('/profile/alice.test', signedInAs(DID))

    expect(await screen.findByRole('button', { name: 'Edit profile' })).toBeInTheDocument()
    // a ghost card after the projects starts a new one
    const ghost = await screen.findByRole('link', { name: 'Add a project' })
    expect(ghost).toHaveAttribute('href', '/profile/alice.test/project/new')
    expect(ghost.closest('li')?.nextElementSibling).toBeNull()
    expect(ghost.closest('li')?.previousElementSibling).toHaveTextContent('Study Bot')
  })

  it("doesn't show edit profile on someone else's page", async () => {
    mockProfileResponse(200, { did: DID, handle: 'alice.test', displayName: 'Alice' })
    renderAt('/profile/alice.test', signedInAs('did:plc:someoneelse'))

    expect(await screen.findByRole('heading', { level: 1, name: 'Alice' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit profile' })).not.toBeInTheDocument()
    // but anyone can pass the page on
    expect(screen.getByRole('button', { name: 'Share' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Add a project' })).not.toBeInTheDocument()
  })

  it('opens the edit form with what is showing and cancel closes it', async () => {
    mockProfileResponse(200, {
      did: DID,
      handle: 'alice.test',
      displayName: 'Alice',
      description: 'bluesky bio',
    })
    renderAt('/profile/alice.test', signedInAs(DID))

    fireEvent.click(await screen.findByRole('button', { name: 'Edit profile' }))
    expect(screen.getByLabelText('Full name')).toHaveValue('Alice')
    expect(screen.getByLabelText('Intro')).toHaveValue('bluesky bio')

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('form', { name: 'Edit profile' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Alice' })).toBeInTheDocument()
  })

  it('opens the edit form in a popup over the profile', async () => {
    mockProfileResponse(200, { did: DID, handle: 'alice.test', displayName: 'Alice' })
    renderAt('/profile/alice.test', signedInAs(DID))

    fireEvent.click(await screen.findByRole('button', { name: 'Edit profile' }))
    const popup = screen.getByRole('dialog', { name: 'Edit profile' })
    expect(within(popup).getByRole('form', { name: 'Edit profile' })).toBeInTheDocument()
    // the profile is still there behind it
    expect(screen.getByRole('heading', { level: 1, name: 'Alice' })).toBeInTheDocument()

    fireEvent.click(within(popup).getByRole('button', { name: 'Close dialog' }))
    expect(screen.queryByRole('dialog', { name: 'Edit profile' })).not.toBeInTheDocument()
  })

  it('saves your edits to your pds and shows them', async () => {
    mockProfileResponse(200, {
      did: DID,
      handle: 'alice.test',
      displayName: 'Alice',
      description: 'bluesky bio',
    })
    renderAt('/profile/alice.test', signedInAs(DID))

    fireEvent.click(await screen.findByRole('button', { name: 'Edit profile' }))
    // starts with what was showing
    expect(screen.getByLabelText('Full name')).toHaveValue('Alice')
    expect(screen.getByLabelText('Intro')).toHaveValue('bluesky bio')

    fireEvent.change(screen.getByLabelText('Job title'), { target: { value: 'Designer' } })
    fireEvent.change(screen.getByLabelText('Intro'), { target: { value: 'I draw things' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    // the popup closes once it's saved
    await waitFor(() => expect(screen.queryByRole('form', { name: 'Edit profile' })).not.toBeInTheDocument())
    expect(screen.getByText('I draw things')).toBeInTheDocument()
    expect(screen.getByText('Designer')).toBeInTheDocument()
    // went to putRecord as alice's profile record
    const put = sessionFetch.mock.calls.find(([path]) => path === '/xrpc/com.atproto.repo.putRecord')!
    expect(JSON.parse(String(put[1].body))).toMatchObject({
      repo: DID,
      collection: 'com.at-folio.profile',
      rkey: 'self',
      record: { fullName: 'Alice', jobTitle: 'Designer', description: 'I draw things' },
    })
  })

  it('says so when the handle has no account', async () => {
    mockProfileResponse(400, { error: 'InvalidRequest', message: 'Profile not found' })
    renderAt('/profile/nobody.test')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Profile not found' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/@nobody\.test/)).toBeInTheDocument()
  })

  it('shows a try again button when bluesky is down', async () => {
    mockProfileResponse(500, {})
    renderAt('/profile/alice.test')

    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  it('cancels a draft order without writing to the PDS', async () => {
    mockProfileResponse(200, { did: DID, handle: 'alice.test', displayName: 'Alice' })
    renderAt('/profile/alice.test', signedInAs(DID))
    fireEvent.click(await screen.findByRole('button', { name: 'Arrange projects' }))
    fireEvent.click(screen.getByRole('button', { name: 'Move Study Bot earlier' }))
    const work = within(screen.getByRole('region', { name: 'Selected work' }))
    expect(work.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Study Bot', 'Bike Map'])
    fireEvent.click(work.getByRole('button', { name: 'Cancel' }))
    expect(work.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Bike Map', 'Study Bot'])
    expect(sessionFetch).not.toHaveBeenCalled()
  })

  it('saves the order to your PDS without overwriting profile fields, and visitors see it on a fresh load', async () => {
    savedPortfolio = {
      uri: `at://${DID}/com.at-folio.profile/self`, cid: CID,
      value: { $type: 'com.at-folio.profile', fullName: 'Alice Smith', description: 'My original intro', links: [{ label: 'GitHub', url: 'https://github.com/alice' }] },
    }
    mockProfileResponse(200, { did: DID, handle: 'alice.test', displayName: 'Alice' })
    renderAt('/profile/alice.test', signedInAs(DID))
    fireEvent.click(await screen.findByRole('button', { name: 'Arrange projects' }))
    fireEvent.click(screen.getByRole('button', { name: 'Move Study Bot earlier' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save order' }))
    expect(await screen.findByText('Project order saved.')).toBeInTheDocument()
    const put = sessionFetch.mock.calls.find(([path]) => path === '/xrpc/com.atproto.repo.putRecord')!
    expect(JSON.parse(String(put[1].body))).toMatchObject({
      repo: DID, collection: 'com.at-folio.profile', rkey: 'self', swapRecord: CID,
      record: { fullName: 'Alice Smith', description: 'My original intro', links: [{ label: 'GitHub', url: 'https://github.com/alice' }], projectOrder: ['3lbreal02', '3lbreal01'] },
    })

    cleanup()
    renderAt('/profile/alice.test')
    await screen.findByRole('heading', { name: 'Study Bot' })
    const work = within(screen.getByRole('region', { name: 'Selected work' }))
    expect(work.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Study Bot', 'Bike Map'])
    expect(screen.queryByRole('button', { name: 'Arrange projects' })).not.toBeInTheDocument()
  })

  it('allows dragging cards and creates the minimal portfolio record when there is none', async () => {
    mockProfileResponse(200, { did: DID, handle: 'alice.test', displayName: 'Alice' })
    renderAt('/profile/alice.test', signedInAs(DID))
    fireEvent.click(await screen.findByRole('button', { name: 'Arrange projects' }))
    const list = screen.getByRole('list', { name: 'Project order' })
    const cards = within(list).getAllByRole('listitem')
    const dataTransfer = { setData: vi.fn(), effectAllowed: '', dropEffect: '' }
    fireEvent.dragStart(cards[1], { dataTransfer })
    fireEvent.dragOver(cards[0], { dataTransfer })
    fireEvent.drop(cards[0], { dataTransfer })
    expect(within(list).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Study Bot', 'Bike Map'])
    expect(within(list).queryByRole('link')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Save order' }))
    expect(await screen.findByText('Project order saved.')).toBeInTheDocument()
    const create = sessionFetch.mock.calls.find(([path]) => path === '/xrpc/com.atproto.repo.createRecord')!
    expect(JSON.parse(String(create[1].body))).toMatchObject({ rkey: 'self', record: { fullName: 'Alice', projectOrder: ['3lbreal02', '3lbreal01'] } })
  })

  it('retains the draft after a failed save and lets you retry', async () => {
    mockProfileResponse(200, { did: DID, handle: 'alice.test', displayName: 'Alice' })
    renderAt('/profile/alice.test', signedInAs(DID))
    fireEvent.click(await screen.findByRole('button', { name: 'Arrange projects' }))
    fireEvent.click(screen.getByRole('button', { name: 'Move Study Bot earlier' }))
    sessionFetch
      .mockImplementationOnce(async () => Response.json({ error: 'RecordNotFound' }, { status: 400 }))
      .mockImplementationOnce(async () => Response.json({ error: 'AuthRequired' }, { status: 403 }))
    fireEvent.click(screen.getByRole('button', { name: 'Save order' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't save the order")
    expect(savedPortfolio).toBeNull()
    expect(within(screen.getByRole('list', { name: 'Project order' })).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Study Bot', 'Bike Map'])
    fireEvent.click(screen.getByRole('button', { name: 'Save order' }))
    expect(await screen.findByText('Project order saved.')).toBeInTheDocument()
  })

  it('keeps a saved order when you edit your profile later', async () => {
    savedPortfolio = {
      uri: `at://${DID}/com.at-folio.profile/self`, cid: CID,
      value: { $type: 'com.at-folio.profile', fullName: 'Alice', projectOrder: ['3lbreal02', '3lbreal01'] },
    }
    mockProfileResponse(200, { did: DID, handle: 'alice.test', displayName: 'Alice' })
    renderAt('/profile/alice.test', signedInAs(DID))
    fireEvent.click(await screen.findByRole('button', { name: 'Edit profile' }))
    await waitFor(() => expect(screen.getByLabelText('Full name')).toHaveValue('Alice'))
    fireEvent.change(screen.getByLabelText('Job title'), { target: { value: 'Designer' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('form', { name: 'Edit profile' })).not.toBeInTheDocument())
    const put = sessionFetch.mock.calls.find(([path]) => path === '/xrpc/com.atproto.repo.putRecord')!
    expect(JSON.parse(String(put[1].body)).record).toMatchObject({ jobTitle: 'Designer', projectOrder: ['3lbreal02', '3lbreal01'] })
  })
})
