import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { XrpcResponseError } from '@atproto/lex'
import { ProjectEditor } from './ProjectEditor.tsx'

const { client, restoreSession } = vi.hoisted(() => ({
  client: {
    listAll: vi.fn(),
    create: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
    uploadBlob: vi.fn(),
    getBlob: vi.fn(),
  },
  restoreSession: vi.fn(),
}))

vi.mock('@atproto/lex', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@atproto/lex')>()
  return {
    ...actual,
    Client: class { constructor() { return client } },
    getBlobCidString: (blob: { ref?: string }) => blob.ref,
    getBlobMime: () => 'image/png',
    XrpcResponseError: class extends Error {
      error: string
      status: number
      constructor(error: string, status = 500) { super(error); this.error = error; this.status = status }
    },
  }
})

vi.mock('../auth/oauth-client.ts', () => ({ restoreOAuthSession: restoreSession }))

const project = {
  $type: 'com.at-folio.temp.project',
  title: 'Portfolio site',
  summary: 'A personal site',
  thumbnail: { ref: 'thumbnail-cid' },
  tiptapJson: { ref: 'json-cid' },
  tiptapHtml: { ref: 'html-cid' },
}
// The mocked XrpcResponseError above takes (error, status).
const xrpcError = (status: number) =>
  new (XrpcResponseError as unknown as new (error: string, status: number) => Error)('Forbidden', status)
const projectUri = 'at://did:example:alice/com.at-folio.temp.project/project-key'

describe('ProjectEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    restoreSession.mockResolvedValue({ did: 'did:example:alice' })
    client.listAll.mockImplementation(async function* () {
      yield { valid: true, uri: projectUri, value: project }
    })
    client.create.mockResolvedValue(undefined)
    client.put.mockResolvedValue(undefined)
    client.delete.mockResolvedValue(undefined)
    client.uploadBlob.mockImplementation(async (_blob: Blob, options: { encoding: string }) => ({
      body: { blob: { ref: `uploaded-${options.encoding}` } },
    }))
    client.getBlob.mockImplementation(async (_did: string, cid: string) => ({
      body: cid === 'thumbnail-cid' ? new Uint8Array([1, 2]) : new TextEncoder().encode(cid === 'json-cid' ? '{"type":"doc","content":[]}' : '<p>hello</p>'),
    }))
    vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:project'), revokeObjectURL: vi.fn() })
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('lists previews, loads a record for editing, and writes the update', async () => {
    render(<ProjectEditor did="did:example:alice" />)
    expect(await screen.findByText('Portfolio site')).toBeTruthy()
    expect(screen.getByAltText('Portfolio site thumbnail')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))

    expect(await screen.findByDisplayValue('Portfolio site')).toBeTruthy()
    expect(screen.getByDisplayValue('{"type":"doc","content":[]}')).toBeTruthy()
    expect(screen.getByDisplayValue('<p>hello</p>')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: '  Updated site  ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Update project' }))

    await waitFor(() => expect(client.put).toHaveBeenCalled())
    expect(client.put.mock.calls[0][1]).toMatchObject({ title: 'Updated site', summary: 'A personal site', thumbnail: project.thumbnail })
    expect(client.put.mock.calls[0][2]).toMatchObject({ rkey: 'project-key', validateRequest: true })
    expect(await screen.findByRole('status')).toBeTruthy()
  })

  it('creates a project and uploads its thumbnail and Tiptap blobs', async () => {
    client.listAll.mockImplementation(async function* () {})
    render(<ProjectEditor did="did:example:alice" />)
    await screen.findByText('No project records yet.')
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'New project' } })
    fireEvent.change(screen.getByLabelText('Summary'), { target: { value: 'New summary' } })
    fireEvent.change(screen.getByLabelText(/Tiptap JSON/), { target: { value: '{bad json' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create project' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Tiptap JSON must be valid JSON.')
    expect(client.create).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText(/Tiptap JSON/), { target: { value: '{"type":"doc","content":[]}' } })
    fireEvent.change(screen.getByLabelText(/Tiptap HTML/), { target: { value: '<p>New</p>' } })
    fireEvent.change(screen.getByLabelText(/Thumbnail/), {
      target: { files: [new File(['image'], 'thumb.png', { type: 'image/png' })] },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create project' }))

    await waitFor(() => expect(client.create).toHaveBeenCalled())
    expect(client.uploadBlob).toHaveBeenCalledTimes(3)
    expect(client.create.mock.calls[0][1]).toMatchObject({
      title: 'New project',
      summary: 'New summary',
      thumbnail: { ref: 'uploaded-image/png' },
      tiptapJson: { ref: 'uploaded-application/json' },
      tiptapHtml: { ref: 'uploaded-text/html' },
    })
  })

  it('rejects unsupported thumbnails and deletes a project', async () => {
    render(<ProjectEditor did="did:example:alice" />)
    await screen.findByText('Portfolio site')
    fireEvent.change(screen.getByLabelText(/Thumbnail/), {
      target: { files: [new File(['file'], 'file.svg', { type: 'image/svg+xml' })] },
    })
    expect(screen.getByRole('alert').textContent).toContain('Choose a JPEG, PNG, WebP, or GIF thumbnail.')
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(client.delete).toHaveBeenCalledWith(expect.anything(), { rkey: 'project-key' }))
  })

  it('skips invalid records and tolerates missing or failing thumbnails', async () => {
    client.listAll.mockImplementation(async function* () {
      yield { valid: false, uri: 'at://bad', value: {} }
      yield { valid: true, uri: projectUri, value: project }
      yield { valid: true, uri: `${projectUri}-2`, value: { title: 'Plain', summary: 'No thumbnail' } }
    })
    client.getBlob.mockRejectedValue(new Error('missing'))
    render(<ProjectEditor did="did:example:alice" />)
    expect(await screen.findByText('Plain')).toBeTruthy()
    expect(screen.getByText('Portfolio site')).toBeTruthy()
    expect(screen.queryByRole('img')).toBeNull()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('reports a load failure', async () => {
    restoreSession.mockRejectedValueOnce(new Error('offline'))
    render(<ProjectEditor did="did:example:alice" />)
    expect((await screen.findByRole('alert')).textContent).toContain('Could not load projects.')
  })

  it('revokes thumbnails loaded after unmounting', async () => {
    let release!: () => void
    const gate = new Promise<void>((r) => { release = r })
    client.listAll.mockImplementation(async function* () {
      await gate
      yield { valid: true, uri: projectUri, value: project }
    })
    const { unmount } = render(<ProjectEditor did="did:example:alice" />)
    await waitFor(() => expect(client.listAll).toHaveBeenCalled())
    unmount()
    release()
    await waitFor(() => expect(vi.mocked(URL.revokeObjectURL).mock.calls[0]?.[0]).toBe('blob:project'))
  })

  it('ignores load errors after unmounting', async () => {
    let fail!: () => void
    const gate = new Promise<void>((_, r) => { fail = () => r(new Error('offline')) })
    client.listAll.mockImplementation(async function* () {
      yield* await gate.then(() => [])
    })
    const { unmount } = render(<ProjectEditor did="did:example:alice" />)
    await waitFor(() => expect(client.listAll).toHaveBeenCalled())
    unmount()
    fail()
    await Promise.resolve()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('edits a record without blobs, cancels, and reports edit failures', async () => {
    client.listAll.mockImplementation(async function* () {
      yield { valid: true, uri: projectUri, value: { title: 'Plain', summary: 'No blobs' } }
    })
    render(<ProjectEditor did="did:example:alice" />)
    await screen.findByText('Plain')
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    expect(await screen.findByDisplayValue('No blobs')).toBeTruthy()
    expect(client.getBlob).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Cancel edit' }))
    expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('')
    expect(screen.getByRole('button', { name: 'Create project' })).toBeTruthy()

    restoreSession.mockRejectedValueOnce(new Error('offline'))
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Could not open this project')
  })

  it('treats blobs without CIDs as empty when editing', async () => {
    client.listAll.mockImplementation(async function* () {
      yield { valid: true, uri: projectUri, value: { title: 'NoCid', summary: 'S', tiptapJson: {}, thumbnail: {} } }
    })
    render(<ProjectEditor did="did:example:alice" />)
    await screen.findByText('NoCid')
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    expect(await screen.findByRole('button', { name: 'Update project' })).toBeTruthy()
    expect(client.getBlob).not.toHaveBeenCalled()
    expect(screen.queryByAltText('Project thumbnail preview')).toBeNull()
  })

  it('rejects oversized Tiptap documents', async () => {
    client.listAll.mockImplementation(async function* () {})
    render(<ProjectEditor did="did:example:alice" />)
    await screen.findByText('No project records yet.')
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Big' } })
    fireEvent.change(screen.getByLabelText('Summary'), { target: { value: 'Big doc' } })
    fireEvent.change(screen.getByLabelText(/Tiptap HTML/), { target: { value: 'x'.repeat(500_001) } })
    fireEvent.click(screen.getByRole('button', { name: 'Create project' }))
    expect((await screen.findByRole('alert')).textContent).toContain('500 KB or smaller')
    expect(client.create).not.toHaveBeenCalled()
  })

  it.each([
    [xrpcError(401), 'cannot write project records'],
    [new Error('offline'), 'Could not save the project.'],
  ])('reports save failures (%s)', async (failure, message) => {
    client.listAll.mockImplementation(async function* () {})
    client.create.mockRejectedValueOnce(failure)
    render(<ProjectEditor did="did:example:alice" />)
    await screen.findByText('No project records yet.')
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'T' } })
    fireEvent.change(screen.getByLabelText('Summary'), { target: { value: 'S' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create project' }))
    expect((await screen.findByRole('alert')).textContent).toContain(message)
    expect(client.uploadBlob).not.toHaveBeenCalled()
  })

  it.each([
    [xrpcError(403), 'cannot delete project records'],
    [new Error('offline'), 'Could not delete the project.'],
  ])('reports delete failures (%s)', async (failure, message) => {
    client.delete.mockRejectedValueOnce(failure)
    render(<ProjectEditor did="did:example:alice" />)
    await screen.findByText('Portfolio site')
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect((await screen.findByRole('alert')).textContent).toContain(message)
  })

  it('clears the form when deleting the project being edited', async () => {
    render(<ProjectEditor did="did:example:alice" />)
    await screen.findByText('Portfolio site')
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    await screen.findByRole('button', { name: 'Update project' })
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect((await screen.findByRole('status')).textContent).toContain('Project deleted.')
    expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('')
  })

  it('rejects oversized thumbnails and ignores an empty selection', async () => {
    render(<ProjectEditor did="did:example:alice" />)
    await screen.findByText('Portfolio site')
    const input = screen.getByLabelText(/Thumbnail/)
    fireEvent.change(input, { target: { files: [] } })
    expect(screen.queryByRole('alert')).toBeNull()
    fireEvent.change(input, {
      target: { files: [new File([new Uint8Array(1024 * 1024 + 1)], 'big.png', { type: 'image/png' })] },
    })
    expect(screen.getByRole('alert').textContent).toContain('Thumbnails must be 1 MB or smaller.')
  })
})
