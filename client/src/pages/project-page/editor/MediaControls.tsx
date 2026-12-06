import { useEffect, useRef, useState } from 'react'
import type { Editor, JSONContent } from '@tiptap/core'
import { Box, Download, FileUp, ImagePlus, Mic, Square, Video } from 'lucide-react'
import { LoadingStatus } from '../../../components/ui/LoadingStatus.tsx'
import {
  EditorError,
  ensureModelViewer,
  MAX_MEDIA_SIZE,
  readDataUrl,
  validateMedia,
  walkDocument,
} from '../../../projects/media.ts'
import { insertMediaFile, insertMediaNode } from './insert-media.ts'
import { VideoDialog } from './VideoDialog.tsx'

type MediaControlsProps = {
  editor: Editor
  disabled: boolean
  // true while a file is being read or audio is recording, saving waits for it
  busy: boolean
  onBusyChange: (busy: boolean) => void
  onError: (message: string | undefined) => void
}

const MAX_RECORDING_MS = 120_000
const MAX_IMPORT_SIZE = 30 * 1024 * 1024

const buttonClass =
  'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-neutral-100 disabled:opacity-50 dark:hover:bg-neutral-800'

function messageOf(error: unknown, fallback: string) {
  return error instanceof EditorError ? error.message : fallback
}

export function MediaControls({ editor, disabled, busy, onBusyChange, onError }: MediaControlsProps) {
  const [recording, setRecording] = useState(false)
  const [videoDialogOpen, setVideoDialogOpen] = useState(false)
  const imageInput = useRef<HTMLInputElement>(null)
  const modelInput = useRef<HTMLInputElement>(null)
  const jsonInput = useRef<HTMLInputElement>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const mounted = useRef(true)

  // leaving the page stops the microphone
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      clearTimeout(timer.current)
      if (recorder.current?.state === 'recording') recorder.current.stop()
    }
  }, [])

  // runs a media task with the editor marked busy, and shows what went wrong
  async function withBusy(task: () => Promise<void>, fallback: string) {
    onBusyChange(true)
    onError(undefined)
    try {
      await task()
    } catch (error) {
      onError(messageOf(error, fallback))
    } finally {
      if (mounted.current) onBusyChange(false)
    }
  }

  function addFile(file?: File) {
    if (!file) return
    void withBusy(() => insertMediaFile(editor, file), 'Could not add this file.')
  }

  async function startRecording() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      onError('Microphone recording is unavailable in this browser. Try Chrome or Safari.')
      return
    }
    onBusyChange(true)
    onError(undefined)
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (error) {
      onBusyChange(false)
      onError(
        error instanceof DOMException && error.name === 'NotAllowedError'
          ? 'Microphone access was denied. You can allow it and try again.'
          : 'Could not start recording. Check your microphone.',
      )
      return
    }
    if (!mounted.current) {
      stream.getTracks().forEach((track) => track.stop())
      return
    }

    const mimeType = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/ogg;codecs=opus',
    ].find((type) => MediaRecorder.isTypeSupported?.(type))
    const active = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
    recorder.current = active
    const chunks: Blob[] = []
    let size = 0
    let failed = false
    active.ondataavailable = (event) => {
      if (event.data.size) {
        chunks.push(event.data)
        size += event.data.size
      }
      if (size > MAX_MEDIA_SIZE && active.state === 'recording') active.stop()
    }
    active.onerror = () => {
      failed = true
    }
    active.onstop = async () => {
      clearTimeout(timer.current)
      stream.getTracks().forEach((track) => track.stop())
      recorder.current = null
      if (!mounted.current) return
      setRecording(false)
      try {
        const audio = new Blob(chunks, { type: active.mimeType || chunks[0]?.type })
        if (failed || !audio.size) throw new EditorError('No audio was recorded. Please try again.')
        if (audio.size > MAX_MEDIA_SIZE) {
          throw new EditorError('Recording exceeds 10 MB. Try a shorter recording.')
        }
        insertMediaNode(editor, { type: 'audioRecording', attrs: { src: await readDataUrl(audio) } })
      } catch (error) {
        onError(messageOf(error, 'Could not insert audio.'))
      } finally {
        onBusyChange(false)
      }
    }
    active.start(1000)
    timer.current = setTimeout(() => {
      if (active.state === 'recording') active.stop()
    }, MAX_RECORDING_MS)
    setRecording(true)
  }

  async function importJson(file: File) {
    if (!/\.json$/i.test(file.name) || file.size > MAX_IMPORT_SIZE) {
      throw new EditorError('Choose a Tiptap JSON file, up to 30 MB.')
    }
    let document
    try {
      document = editor.schema.nodeFromJSON(JSON.parse(await file.text()))
      if (document.type !== editor.schema.topNodeType) throw new Error('not a document')
      document.check()
    } catch {
      throw new EditorError('This is not a Tiptap document this editor supports.')
    }
    const content = document.toJSON() as JSONContent
    // imported media belongs to another record so never reuse its blob references
    walkDocument(content, (node) => {
      if (node.attrs) delete node.attrs.mediaCid
    })
    const current = editor.getJSON()
    validateMedia(
      editor.isEmpty ? content : { type: 'doc', content: [...(current.content ?? []), ...(content.content ?? [])] },
    )
    await ensureModelViewer(content)
    // replaces an empty document, otherwise adds to it at the cursor
    if (editor.isEmpty) editor.commands.setContent(content, { errorOnInvalidContent: true })
    else editor.chain().focus().insertContentAt(editor.state.selection.to, content.content ?? []).run()
  }

  function downloadJson() {
    const content = editor.getJSON()
    walkDocument(content, (node) => {
      if (node.attrs) delete node.attrs.mediaCid
    })
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = 'portfolio.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const locked = disabled || busy

  return (
    <>
      <div role="group" aria-label="Add media" className="flex flex-wrap gap-1">
        <button type="button" disabled={locked} onClick={() => imageInput.current?.click()} className={buttonClass}>
          <ImagePlus size={18} aria-hidden="true" />
          Add image
        </button>
        <button
          type="button"
          // stays clickable while recording so you can stop it
          disabled={disabled || (busy && !recording)}
          onClick={() => (recording ? recorder.current?.stop() : void startRecording())}
          className={buttonClass}
        >
          {recording ? <Square size={18} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
          {recording ? 'Stop recording' : 'Record audio'}
        </button>
        <button type="button" disabled={locked} onClick={() => modelInput.current?.click()} className={buttonClass}>
          <Box size={18} aria-hidden="true" />
          Add 3D model
        </button>
        <button
          type="button"
          disabled={locked}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setVideoDialogOpen(true)}
          className={buttonClass}
        >
          <Video size={18} aria-hidden="true" />
          Add video
        </button>
        <button type="button" disabled={locked} onClick={() => jsonInput.current?.click()} className={buttonClass}>
          <FileUp size={18} aria-hidden="true" />
          Import JSON
        </button>
        <button type="button" disabled={locked} onClick={downloadJson} className={buttonClass}>
          <Download size={18} aria-hidden="true" />
          Download JSON
        </button>
        <input
          ref={imageInput}
          aria-label="Body image"
          hidden
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={(event) => {
            addFile(event.target.files?.[0])
            event.target.value = ''
          }}
        />
        <input
          ref={modelInput}
          aria-label="3D model file"
          hidden
          type="file"
          accept=".glb"
          onChange={(event) => {
            addFile(event.target.files?.[0])
            event.target.value = ''
          }}
        />
        <input
          ref={jsonInput}
          aria-label="Import document"
          hidden
          type="file"
          accept=".json"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) {
              void withBusy(async () => {
                try {
                  await importJson(file)
                } catch (error) {
                  // the draft is left as it was
                  throw new EditorError(`Could not import: ${messageOf(error, 'unexpected error.')}`)
                }
              }, 'Could not import this document.')
            }
            event.target.value = ''
          }}
        />
      </div>
      {videoDialogOpen && <VideoDialog editor={editor} onClose={() => setVideoDialogOpen(false)} />}
      {busy && (
        <LoadingStatus className="basis-full px-2 pb-1 text-sm">
          {recording ? 'Recording… Stop when you’re done (maximum 2 minutes).' : 'Preparing media…'}
        </LoadingStatus>
      )}
    </>
  )
}
