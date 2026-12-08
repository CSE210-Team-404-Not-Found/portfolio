import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ProjectEditor } from './ProjectEditor.tsx'
import { cropThumbnail } from './editor/thumbnail-crop.ts'

// jsdom has no canvas, so cropping hands back a stand-in file
vi.mock('./editor/thumbnail-crop.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./editor/thumbnail-crop.ts')>()),
  cropThumbnail: vi.fn(),
}))
const cropped = new File(['cropped'], 'cropped.png', { type: 'image/png' })

// picking a thumbnail opens the crop popup; this accepts the crop
async function acceptCrop() {
  const popup = screen.getByRole('dialog', { name: 'Crop thumbnail' })
  fireEvent.click(within(popup).getByRole('button', { name: 'Use thumbnail' }))
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Crop thumbnail' })).not.toBeInTheDocument())
}

function renderEditor(props: Partial<Parameters<typeof ProjectEditor>[0]> = {}) {
  const onSave = vi.fn()
  const view = render(
    <ProjectEditor saving={false} onSave={onSave} onCancel={() => {}} {...props} />,
  )
  return { onSave, ...view }
}

// types into the description the way a browser does, prosemirror reads the change from the dom
async function typeDescription(html: string) {
  await act(async () => {
    const description = screen.getByRole('textbox', { name: 'Description' })
    description.innerHTML = html
    fireEvent.input(description)
  })
}

function stubMicrophone(getUserMedia?: () => Promise<unknown>) {
  // prosemirror reads these when it starts up
  const { platform, userAgent, vendor } = navigator
  vi.stubGlobal('navigator', {
    platform,
    userAgent,
    vendor,
    maxTouchPoints: 0,
    mediaDevices: getUserMedia && { getUserMedia },
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.mocked(cropThumbnail).mockReset()
  vi.useRealTimers()
  Reflect.deleteProperty(document, 'elementFromPoint')
})

describe('ProjectEditor', () => {
  it('keeps a new thumbnail across preview and editing, and supplies its MIME type when the file picker omits it', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValueOnce('blob:crop-source').mockReturnValue('blob:new-thumbnail')
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    vi.mocked(cropThumbnail).mockResolvedValue(cropped)
    const { onSave } = renderEditor()
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'New project' } })
    fireEvent.change(screen.getByLabelText('Summary'), { target: { value: 'A project with a cover' } })
    fireEvent.change(screen.getByLabelText('Thumbnail'), {
      target: { files: [new File(['png'], 'download.PNG')] },
    })
    await acceptCrop()
    expect(vi.mocked(cropThumbnail).mock.calls[0][0]).toMatchObject({ name: 'download.PNG', type: 'image/png' })
    // the popup's copy of the image is let go once it closes
    expect(revoke).toHaveBeenCalledWith('blob:crop-source')
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }))
    expect(screen.getByAltText('Project thumbnail')).toHaveAttribute('src', 'blob:new-thumbnail')
    expect(revoke).not.toHaveBeenCalledWith('blob:new-thumbnail')
    fireEvent.click(screen.getByRole('button', { name: 'Back to editing' }))
    expect(screen.getByAltText('Project thumbnail')).toHaveAttribute('src', 'blob:new-thumbnail')
    fireEvent.click(screen.getByRole('button', { name: 'Create project' }))
    expect(onSave.mock.calls[0][0].thumbnailFile).toBe(cropped)
  })

  it('crops a new thumbnail in a popup, and cancelling keeps the old one', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:crop-source')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    renderEditor({
      initial: { title: 'Bike Map', summary: 'Racks', thumbnailUrl: 'https://pds.example/thumb', collaborators: [], edits: [], document: { type: 'doc', content: [] } },
    })
    fireEvent.change(screen.getByLabelText('Thumbnail'), {
      target: { files: [new File(['png'], 'new.png', { type: 'image/png' })] },
    })
    const popup = screen.getByRole('dialog', { name: 'Crop thumbnail' })
    expect(within(popup).getByAltText('Thumbnail crop preview')).toHaveAttribute('src', 'blob:crop-source')
    fireEvent.change(within(popup).getByLabelText('Zoom'), { target: { value: '2' } })
    fireEvent.click(within(popup).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog', { name: 'Crop thumbnail' })).not.toBeInTheDocument()
    expect(cropThumbnail).not.toHaveBeenCalled()
    expect(screen.getByAltText('Project thumbnail')).toHaveAttribute('src', 'https://pds.example/thumb')
  })

  it('crops with the chosen position and says why a crop failed', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:crop-source')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    vi.mocked(cropThumbnail).mockRejectedValue(new Error('The cropped thumbnail is still over 1 MB. Try a smaller image.'))
    renderEditor()
    fireEvent.change(screen.getByLabelText('Thumbnail'), {
      target: { files: [new File(['png'], 'new.png', { type: 'image/png' })] },
    })
    const popup = screen.getByRole('dialog', { name: 'Crop thumbnail' })
    fireEvent.change(within(popup).getByLabelText('Vertical focus'), { target: { value: '20' } })
    fireEvent.change(within(popup).getByLabelText('Zoom'), { target: { value: '1.5' } })
    fireEvent.click(within(popup).getByRole('button', { name: 'Use thumbnail' }))
    expect(await within(popup).findByRole('alert')).toHaveTextContent('still over 1 MB')
    expect(vi.mocked(cropThumbnail).mock.calls[0][1]).toEqual({ x: 50, y: 20, zoom: 1.5 })
    // the popup stays open to try again
    expect(within(popup).getByRole('button', { name: 'Use thumbnail' })).toBeEnabled()
    expect(screen.queryByAltText('Project thumbnail')).not.toBeInTheDocument()
  })

  it('keeps the title on one line', () => {
    renderEditor()
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Bike\nMap' } })
    expect(screen.getByLabelText('Title')).toHaveValue('Bike Map')
  })

  it('hands back the title, summary, description, and thumbnail', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:thumb')
    const { onSave } = renderEditor()
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'New project' } })
    fireEvent.change(screen.getByLabelText('Summary'), { target: { value: 'New summary' } })
    await typeDescription('<p>My <strong>new</strong> project</p>')
    vi.mocked(cropThumbnail).mockResolvedValue(cropped)
    const thumbnail = new File(['image'], 'thumb.png', { type: 'image/png' })
    fireEvent.change(screen.getByLabelText(/Thumbnail/), { target: { files: [thumbnail] } })
    await acceptCrop()
    expect(screen.getByAltText('Project thumbnail')).toHaveAttribute('src', 'blob:thumb')

    fireEvent.click(screen.getByRole('button', { name: 'Create project' }))

    expect(onSave).toHaveBeenCalledOnce()
    const draft = onSave.mock.calls[0][0]
    expect(draft).toMatchObject({ title: 'New project', summary: 'New summary', thumbnailFile: cropped })
    expect(draft.document.content[0].content).toContainEqual({ type: 'text', marks: [{ type: 'bold' }], text: 'new' })
  })

  it('opens an existing project with its description', () => {
    renderEditor({
      initial: {
        title: 'Portfolio site',
        summary: 'A personal site',
        thumbnailUrl: 'https://pds.example/thumb',
        collaborators: [],
        edits: [],
        document: {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'My contribution', marks: [{ type: 'bold' }] }] }],
        },
      },
      onDelete: () => {},
    })
    expect(screen.getByLabelText('Title')).toHaveValue('Portfolio site')
    expect(screen.getByText('My contribution').tagName).toBe('STRONG')
    expect(screen.getByAltText('Project thumbnail')).toHaveAttribute('src', 'https://pds.example/thumb')
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeInTheDocument()
  })

  it('shows why saving failed', () => {
    renderEditor({ error: 'Description must be 20,000 characters or fewer.' })
    expect(screen.getByRole('alert')).toHaveTextContent('20,000 characters')
  })

  it('rejects unsupported and oversized thumbnails', () => {
    const { onSave } = renderEditor()
    fireEvent.change(screen.getByLabelText(/Thumbnail/), {
      target: { files: [new File(['file'], 'file.svg', { type: 'image/svg+xml' })] },
    })
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a JPEG, PNG, WebP, or GIF thumbnail.')
    fireEvent.change(screen.getByLabelText(/Thumbnail/), {
      target: { files: [new File([new ArrayBuffer(1024 * 1024 + 1)], 'big.png', { type: 'image/png' })] },
    })
    expect(screen.getByRole('alert')).toHaveTextContent('Thumbnails must be 1 MB or smaller.')
    expect(onSave).not.toHaveBeenCalled()
  })

  it('formats the description from the toolbar', () => {
    renderEditor()
    for (const name of ['Subheading', 'Bold', 'Italic', 'Bullet list', 'Numbered list']) {
      fireEvent.click(screen.getByRole('button', { name }))
      expect(screen.getByRole('button', { name }), name).toHaveAttribute('aria-pressed', 'true')
    }
    // pressing a button keeps the selection in the description
    expect(fireEvent.mouseDown(screen.getByRole('button', { name: 'Bold' }))).toBe(false)
    expect(fireEvent.mouseDown(screen.getByRole('button', { name: 'Add video' }))).toBe(false)
  })

  it('turns a pasted YouTube link into a video', () => {
    const { container } = renderEditor()
    const description = screen.getByRole('textbox', { name: 'Description' })
    const paste = (text: string) =>
      fireEvent.paste(description, { clipboardData: { getData: (type: string) => (type === 'text/plain' ? text : '') } })
    paste('https://youtu.be/abcdefghijk')
    expect(container.querySelector('iframe')?.getAttribute('src')).toContain('abcdefghijk')
    // anything else is pasted as it is
    paste('plain words')
    expect(description).toHaveTextContent('plain words')
  })

  it('adds a dropped image where it landed', async () => {
    renderEditor()
    const description = screen.getByRole('textbox', { name: 'Description' })
    // jsdom has no layout, so prosemirror is told what's under the pointer
    document.elementFromPoint = () => description
    const drop = (files: File[]) => fireEvent.drop(description, { dataTransfer: { files, getData: () => '' } })
    expect(drop([new File(['png'], 'dropped.png', { type: 'image/png' })])).toBe(false)
    expect(await screen.findByAltText('dropped')).toHaveAttribute('src', 'data:image/png;base64,cG5n')
    expect(drop([new File(['x'], 'notes.txt', { type: 'text/plain' })])).toBe(false)
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a PNG, JPEG, WebP, GIF, or GLB file.')
    // dropping text is left to the editor
    expect(drop([])).toBe(true)
  })

  it('adds an image from the file picker and refuses other files', async () => {
    const open = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {})
    renderEditor()
    for (const name of ['Add image', 'Add 3D model', 'Import JSON']) fireEvent.click(screen.getByRole('button', { name }))
    expect(open).toHaveBeenCalledTimes(3)
    fireEvent.change(screen.getByLabelText('Body image'), {
      target: { files: [new File(['png'], 'picked.png', { type: 'image/png' })] },
    })
    expect(await screen.findByAltText('picked')).toHaveAttribute('src', 'data:image/png;base64,cG5n')
    fireEvent.change(screen.getByLabelText('3D model file'), {
      target: { files: [new File(['x'], 'notes.txt', { type: 'text/plain' })] },
    })
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a PNG, JPEG, WebP, GIF, or GLB file.')
  })

  it('downloads the description as JSON without the saved media references', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:document')
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    renderEditor({
      initial: {
        title: 'Portfolio site',
        summary: 'A personal site',
        collaborators: [],
        edits: [],
        document: {
          type: 'doc',
          content: [{ type: 'image', attrs: { src: 'https://pds.example/img', alt: 'Saved image', mediaCid: 'bafkreiabc' } }],
        },
      },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Download JSON' }))
    expect(click).toHaveBeenCalledOnce()
    const json = await (createObjectURL.mock.calls[0][0] as Blob).text()
    expect(json).toContain('"alt": "Saved image"')
    expect(json).not.toContain('mediaCid')
    vi.runAllTimers()
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:document')
  })

  it('asks before deleting', () => {
    const onDelete = vi.fn()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    renderEditor({ onDelete })
    fireEvent.click(screen.getByRole('button', { name: 'Delete project' }))
    expect(onDelete).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Delete project' }))
    expect(confirm).toHaveBeenCalledTimes(2)
    expect(onDelete).toHaveBeenCalledOnce()
  })

  it('imports a document with media without saving it', async () => {
    const { onSave } = renderEditor()
    const document = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'My imported project' }] },
        { type: 'image', attrs: { src: 'data:image/png;base64,aGVsbG8=', alt: 'Demo image' } },
        { type: 'audioRecording', attrs: { src: 'data:audio/wav;base64,aGVsbG8=' } },
      ],
    }
    const file = new File([JSON.stringify(document)], 'portfolio.json', { type: 'application/json' })
    fireEvent.change(screen.getByLabelText('Import document'), { target: { files: [file] } })

    expect(await screen.findByText('My imported project')).toBeInTheDocument()
    expect(screen.getByAltText('Demo image')).toBeInTheDocument()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('only imports JSON files, after what is already written', async () => {
    renderEditor()
    await typeDescription('<p>Already here</p>')
    const importFile = (file: File) =>
      fireEvent.change(screen.getByLabelText('Import document'), { target: { files: [file] } })
    importFile(new File(['{}'], 'notes.txt', { type: 'text/plain' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a Tiptap JSON file, up to 30 MB.')
    const document = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Imported after' }] }] }
    importFile(new File([JSON.stringify(document)], 'more.json', { type: 'application/json' }))
    expect(await screen.findByText('Imported after')).toBeInTheDocument()
    expect(screen.getByText('Already here')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('keeps the draft when an imported file is not a document', async () => {
    renderEditor()
    await typeDescription('<p>Keep me</p>')
    const file = new File(['{"type":"doc","content":[{"type":"unknown"}]}'], 'broken.json', {
      type: 'application/json',
    })
    fireEvent.change(screen.getByLabelText('Import document'), { target: { files: [file] } })
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not import')
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveTextContent('Keep me')
  })

  it('says when recording is unavailable', () => {
    stubMicrophone()
    renderEditor()
    fireEvent.click(screen.getByRole('button', { name: 'Record audio' }))
    expect(screen.getByRole('alert')).toHaveTextContent('unavailable in this browser')
  })

  it('says so when the microphone is blocked', async () => {
    stubMicrophone(() => Promise.reject(new DOMException('Denied', 'NotAllowedError')))
    vi.stubGlobal('MediaRecorder', class {})
    renderEditor()
    fireEvent.click(screen.getByRole('button', { name: 'Record audio' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Microphone access was denied')
  })

  it('adds the recording when it stops and turns the microphone off', async () => {
    const stopTrack = vi.fn()
    stubMicrophone(() => Promise.resolve({ getTracks: () => [{ stop: stopTrack }] }))
    vi.stubGlobal(
      'MediaRecorder',
      class {
        state = 'inactive'
        mimeType = 'audio/webm'
        ondataavailable: ((event: { data: Blob }) => void) | null = null
        onstop: (() => Promise<void>) | null = null
        onerror: (() => void) | null = null
        start() {
          this.state = 'recording'
        }
        stop() {
          this.state = 'inactive'
          this.ondataavailable?.({ data: new Blob(['audio'], { type: 'audio/webm' }) })
          void this.onstop?.()
        }
      },
    )
    const { container } = renderEditor()
    fireEvent.click(screen.getByRole('button', { name: 'Record audio' }))
    const stop = await screen.findByRole('button', { name: 'Stop recording' })
    expect(container.querySelector('audio')).toBeNull()
    // can't save halfway through a recording
    expect(screen.getByRole('button', { name: 'Create project' })).toBeDisabled()

    fireEvent.click(stop)
    await waitFor(() =>
      expect(container.querySelector('audio')?.getAttribute('src')).toContain('data:audio/webm;base64,'),
    )
    expect(stopTrack).toHaveBeenCalled()
    // saving opens up again once the recording is in, which can land a moment after the audio shows
    await waitFor(() => expect(screen.getByRole('button', { name: 'Create project' })).toBeEnabled())
  })

  it('adds a link from the dialog without submitting the project', () => {
    const { onSave } = renderEditor()
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Add link' }))
    expect(screen.getByRole('dialog', { name: 'Add link' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Text'), { target: { value: 'My repository' } })
    fireEvent.change(screen.getByLabelText('Link URL'), { target: { value: 'https://github.com/example/project' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply link' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('link', { name: 'My repository' })).toHaveAttribute(
      'href',
      'https://github.com/example/project',
    )
    expect(onSave).not.toHaveBeenCalled()
  })

  it('only adds YouTube videos', () => {
    const { container, onSave } = renderEditor()
    fireEvent.click(screen.getByRole('button', { name: 'Add video' }))
    fireEvent.change(screen.getByLabelText('Video URL'), { target: { value: 'https://example.com/video' } })
    fireEvent.click(screen.getByRole('button', { name: 'Insert video' }))
    expect(screen.getByRole('alert')).toHaveTextContent('YouTube')

    fireEvent.change(screen.getByLabelText('Video URL'), { target: { value: 'https://youtu.be/abcdefghijk' } })
    fireEvent.click(screen.getByRole('button', { name: 'Insert video' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(container.querySelector('iframe')?.getAttribute('src')).toContain(
      'youtube-nocookie.com/embed/abcdefghijk',
    )
    expect(onSave).not.toHaveBeenCalled()
  })

  it('closes the dialogs without adding anything', () => {
    const { container } = renderEditor()
    fireEvent.click(screen.getByRole('button', { name: 'Add link' }))
    fireEvent.change(screen.getByLabelText('Text'), { target: { value: 'Do not insert' } })
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveTextContent('')

    fireEvent.click(screen.getByRole('button', { name: 'Add video' }))
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(container.querySelector('iframe')).toBeNull()

    // escape closes it too
    fireEvent.click(screen.getByRole('button', { name: 'Add video' }))
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('keeps the draft across preview, section reordering and a save', async () => {
    const { onSave } = renderEditor()
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'A thoughtful portfolio' } })
    fireEvent.change(screen.getByLabelText('Summary'), { target: { value: 'Built for everyone' } })
    fireEvent.change(screen.getByLabelText('Section 1 title'), { target: { value: 'The idea' } })
    await typeDescription('<p>First section content</p>')
    fireEvent.click(screen.getByRole('button', { name: 'Add section' }))
    fireEvent.change(screen.getByLabelText('Section 2 title'), { target: { value: 'The result' } })
    fireEvent.change(screen.getByLabelText('Section 2 layout'), { target: { value: 'text-right' } })
    await act(async () => {
      const description = screen.getByRole('textbox', { name: 'Section 2 description' })
      description.innerHTML = '<p>Second section content</p>'
      fireEvent.input(description)
    })
    fireEvent.click(screen.getByRole('button', { name: 'Move section 2 up' }))
    expect(screen.getByLabelText('Section 1 title')).toHaveValue('The result')
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }))
    expect(screen.getByRole('heading', { name: 'A thoughtful portfolio' })).toBeInTheDocument()
    expect(screen.getByText('Second section content')).toBeInTheDocument()
    expect(onSave).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Back to editing' }))
    expect(screen.getByLabelText('Section 1 title')).toHaveValue('The result')
    expect(screen.getByLabelText('Section 1 layout')).toHaveValue('text-right')
    expect(screen.getByRole('textbox', { name: 'Section 2 description' })).toHaveTextContent('First section content')
    fireEvent.click(screen.getByRole('button', { name: 'Create project' }))
    const saved = onSave.mock.calls[0][0].document.content
    expect(saved[0]).toMatchObject({ type: 'heading', attrs: { sectionLayout: 'text-right' }, content: [{ type: 'text', text: 'The result' }] })
    expect(saved[1].content[0].text).toBe('Second section content')
    expect(saved[2].content[0].text).toBe('The idea')
  })

  it('omits empty authoring sections from a published draft', () => {
    const { onSave } = renderEditor()
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Minimal project' } })
    fireEvent.change(screen.getByLabelText('Summary'), { target: { value: 'A short introduction' } })
    fireEvent.change(screen.getByLabelText('Section 1 title'), { target: { value: 'Empty notes' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add section' }))
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }))
    expect(screen.queryByRole('heading', { name: 'Design notes' })).toBeNull()
    expect(screen.queryByText('Empty notes')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Create project' }))
    expect(onSave.mock.calls[0][0].document).toEqual({ type: 'doc', content: [{ type: 'paragraph' }] })
  })

  it('preserves section content when removal is cancelled', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    renderEditor()
    await typeDescription('<p>Keep this work</p>')
    fireEvent.click(screen.getByRole('button', { name: 'Remove section 1' }))
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveTextContent('Keep this work')
    fireEvent.click(screen.getByRole('button', { name: 'Remove section 1' }))
    expect(confirm).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('textbox', { name: 'Description' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Add section' })).toBeEnabled()
  })
  it('accepts a dropped thumbnail and retains the previous image after an invalid drop', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:dropped-thumb')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    vi.mocked(cropThumbnail).mockResolvedValue(cropped)
    renderEditor()
    const target = screen.getByLabelText('Thumbnail').closest('label')!
    const png = new File(['png'], 'download.PNG', { type: 'image/png' })
    expect(fireEvent.drop(target, { dataTransfer: { files: [png] } })).toBe(false)
    await acceptCrop()
    expect(screen.getByAltText('Project thumbnail')).toHaveAttribute('src', 'blob:dropped-thumb')
    fireEvent.drop(target, { dataTransfer: { files: [new File(['x'], 'wrong.txt', { type: 'text/plain' })] } })
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a JPEG')
    expect(screen.getByAltText('Project thumbnail')).toHaveAttribute('src', 'blob:dropped-thumb')
  })

  it('imports dropped JSON into the description and leaves it intact after an invalid import', async () => {
    renderEditor()
    const description = screen.getByRole('textbox', { name: 'Description' })
    document.elementFromPoint = () => description
    const json = new File([JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Dropped research notes' }] }] })], 'notes.json', { type: 'application/json' })
    fireEvent.drop(description, { dataTransfer: { files: [json], getData: () => '' } })
    expect(await screen.findByText('Dropped research notes')).toBeInTheDocument()
    fireEvent.drop(description, { dataTransfer: { files: [new File(['bad'], 'bad.json')], getData: () => '' } })
    expect(await screen.findByRole('alert')).toHaveTextContent('not a Tiptap document')
    expect(screen.getByText('Dropped research notes')).toBeInTheDocument()
  })

})
