import { useEffect, useRef, useState } from 'react'
import { EditorError, MAX_MEDIA_SIZE, messageOf } from '../../../projects/media.ts'

const MAX_RECORDING_MS = 120_000

type AudioRecorderOptions = {
  // gets the finished recording to add it to the description
  onRecorded: (audio: Blob) => Promise<void>
  // the editor is busy from the moment recording starts until the recording is added
  onBusyChange: (busy: boolean) => void
  onError: (message: string | undefined) => void
}

/** Records from the microphone with MediaRecorder, for up to two minutes or 10 MB. */
export function useAudioRecorder({ onRecorded, onBusyChange, onError }: AudioRecorderOptions) {
  const [recording, setRecording] = useState(false)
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

  async function start() {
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
        await onRecorded(audio)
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

  function stop() {
    recorder.current?.stop()
  }

  return { recording, start, stop }
}
