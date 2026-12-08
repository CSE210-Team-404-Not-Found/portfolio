import { useRef, useState, type PointerEvent } from 'react'
import { Button } from '../../../components/ui/Button.tsx'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { ErrorMessage } from '../../../components/ui/ErrorMessage.tsx'
import { cropThumbnail, type ThumbnailCrop } from './thumbnail-crop.ts'

type ThumbnailCropDialogProps = {
  file: File
  // an object url for the file, made and revoked by whoever opens this
  src: string
  onCrop: (file: File) => void
  onCancel: () => void
}

const clamp = (value: number) => Math.min(100, Math.max(0, value))

/** Picks the 2:1 part of a new thumbnail to keep, by dragging the image or with the sliders. */
export function ThumbnailCropDialog({ file, src, onCrop, onCancel }: ThumbnailCropDialogProps) {
  const [crop, setCrop] = useState<ThumbnailCrop>({ x: 50, y: 50, zoom: 1 })
  const [cropping, setCropping] = useState(false)
  const [error, setError] = useState<string>()
  const drag = useRef<{ x: number; y: number; crop: ThumbnailCrop } | null>(null)

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    drag.current = { x: event.clientX, y: event.clientY, crop }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current
    if (!start) return
    const frame = event.currentTarget.getBoundingClientRect()
    // dragging the image right shows more of its left side
    setCrop({
      ...start.crop,
      x: clamp(start.crop.x - ((event.clientX - start.x) / frame.width) * 100),
      y: clamp(start.crop.y - ((event.clientY - start.y) / frame.height) * 100),
    })
  }

  async function apply() {
    setCropping(true)
    setError(undefined)
    try {
      onCrop(await cropThumbnail(file, crop))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn't crop the image.")
      setCropping(false)
    }
  }

  const sliders = [
    { label: 'Horizontal focus', key: 'x', min: 0, max: 100, step: 1 },
    { label: 'Vertical focus', key: 'y', min: 0, max: 100, step: 1 },
    { label: 'Zoom', key: 'zoom', min: 1, max: 3, step: 0.05 },
  ] as const

  return (
    <Dialog title="Crop thumbnail" onClose={onCancel}>
      <div
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={() => { drag.current = null }}
        onPointerCancel={() => { drag.current = null }}
        className="aspect-[2/1] cursor-grab touch-none overflow-hidden rounded-xl bg-warm-gray/30 active:cursor-grabbing"
      >
        <img
          src={src}
          alt="Thumbnail crop preview"
          draggable={false}
          className="h-full w-full object-cover select-none"
          style={{
            objectPosition: `${crop.x}% ${crop.y}%`,
            transform: `scale(${crop.zoom})`,
            transformOrigin: `${crop.x}% ${crop.y}%`,
          }}
        />
      </div>
      <p className="mt-2 text-xs text-taupe">Drag the image to choose what shows. Thumbnails are cut to 2:1.</p>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {sliders.map((slider) => (
          <label key={slider.key} className="block text-xs text-taupe">
            {slider.label}
            <input
              type="range"
              aria-label={slider.label}
              min={slider.min}
              max={slider.max}
              step={slider.step}
              value={crop[slider.key]}
              onChange={(event) => setCrop({ ...crop, [slider.key]: Number(event.target.value) })}
              className="mt-2 block w-full accent-taupe"
            />
          </label>
        ))}
      </div>

      {error && <ErrorMessage className="mt-4">{error}</ErrorMessage>}

      <div className="mt-5 flex justify-end gap-3">
        <Button variant="secondary" onClick={onCancel} disabled={cropping}>
          Cancel
        </Button>
        <Button variant="primary" onClick={() => void apply()} disabled={cropping}>
          {cropping ? 'Cropping…' : 'Use thumbnail'}
        </Button>
      </div>
    </Dialog>
  )
}
