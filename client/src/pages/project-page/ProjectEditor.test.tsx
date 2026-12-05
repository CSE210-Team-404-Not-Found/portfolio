import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ProjectEditor } from './ProjectEditor.tsx'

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

function stubMicrophone(getUserMedia: () => Promise<unknown>) {
  // prosemirror reads these when it starts up
  const { platform, userAgent, vendor } = navigator
  vi.stubGlobal('navigator', { platform, userAgent, vendor, maxTouchPoints: 0, mediaDevices: { getUserMedia } })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('ProjectEditor', () => {
  it('hands back the title, summary, description, and thumbnail', async () => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:thumb')
    const { onSave } = renderEditor()
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'New project' } })
    fireEvent.change(screen.getByLabelText('Summary'), { target: { value: 'New summary' } })
    await typeDescription('<p>My <strong>new</strong> project</p>')
    const thumbnail = new File(['image'], 'thumb.png', { type: 'image/png' })
    fireEvent.change(screen.getByLabelText(/Thumbnail/), { target: { files: [thumbnail] } })
    expect(screen.getByAltText('Project thumbnail')).toHaveAttribute('src', 'blob:thumb')

    fireEvent.click(screen.getByRole('button', { name: 'Create project' }))

    expect(onSave).toHaveBeenCalledOnce()
    const draft = onSave.mock.calls[0][0]
    expect(draft).toMatchObject({ title: 'New project', summary: 'New summary', thumbnailFile: thumbnail })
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

  it('rejects unsupported thumbnails', () => {
    const { onSave } = renderEditor()
    fireEvent.change(screen.getByLabelText(/Thumbnail/), {
      target: { files: [new File(['file'], 'file.svg', { type: 'image/svg+xml' })] },
    })
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a JPEG, PNG, WebP, or GIF thumbnail.')
    expect(onSave).not.toHaveBeenCalled()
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
    expect(screen.getByRole('button', { name: 'Create project' })).toBeEnabled()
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
  })
})
