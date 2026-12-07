import { useRef, useState } from 'react'
import type { Editor } from '@tiptap/core'
import { Box, Download, FileUp, ImagePlus, Mic, Square, Video } from 'lucide-react'
import { LoadingStatus } from '../../../components/ui/LoadingStatus.tsx'
import { EditorError, messageOf, readDataUrl } from '../../../projects/media.ts'
import { insertMediaFile, insertMediaNode } from './insert-media.ts'
import { downloadJson, importJson } from './json-file.ts'
import { useAudioRecorder } from './useAudioRecorder.ts'
import { VideoDialog } from './VideoDialog.tsx'

type MediaControlsProps = {
  editor: Editor
  disabled: boolean
  // true while a file is being read or audio is recording, saving waits for it
  busy: boolean
  onBusyChange: (busy: boolean) => void
  onError: (message: string | undefined) => void
}

const buttonClass =
  'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-neutral-100 disabled:opacity-50 dark:hover:bg-neutral-800'

export function MediaControls({ editor, disabled, busy, onBusyChange, onError }: MediaControlsProps) {
  const [videoDialogOpen, setVideoDialogOpen] = useState(false)
  const imageInput = useRef<HTMLInputElement>(null)
  const modelInput = useRef<HTMLInputElement>(null)
  const jsonInput = useRef<HTMLInputElement>(null)
  const { recording, start: startRecording, stop: stopRecording } = useAudioRecorder({
    onRecorded: async (audio) =>
      insertMediaNode(editor, { type: 'audioRecording', attrs: { src: await readDataUrl(audio) } }),
    onBusyChange,
    onError,
  })

  // runs a media task with the editor marked busy, and shows what went wrong
  async function withBusy(task: () => Promise<void>, fallback: string) {
    onBusyChange(true)
    onError(undefined)
    try {
      await task()
    } catch (error) {
      onError(messageOf(error, fallback))
    } finally {
      onBusyChange(false)
    }
  }

  function addFile(file?: File) {
    if (!file) return
    void withBusy(() => insertMediaFile(editor, file), 'Could not add this file.')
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
          onClick={() => (recording ? stopRecording() : void startRecording())}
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
        <button type="button" disabled={locked} onClick={() => jsonInput.current?.click()} className={buttonClass}
          onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = locked ? 'none' : 'copy' }}
          onDrop={(event) => {
            event.preventDefault()
            event.stopPropagation()
            const file = event.dataTransfer.files[0]
            if (file && !locked) void withBusy(() => importJson(editor, file), 'Could not import this document.')
          }}>
          <FileUp size={18} aria-hidden="true" />
          Import JSON
        </button>
        <button type="button" disabled={locked} onClick={() => downloadJson(editor)} className={buttonClass}>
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
                  await importJson(editor, file)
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
