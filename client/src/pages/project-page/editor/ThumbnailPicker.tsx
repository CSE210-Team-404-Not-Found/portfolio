import { useState } from 'react'
import { ImageUp } from 'lucide-react'
import { MAX_IMAGE_SIZE } from '../../../projects/media.ts'
import { COVER_CLASS } from '../ProjectLayout.tsx'
import { ThumbnailCropDialog } from './ThumbnailCropDialog.tsx'

type ThumbnailPickerProps = {
  // the saved thumbnail, shown until a new one is picked
  current?: string
  onPick: (file: File) => void
  onError: (message: string | undefined) => void
  disabled?: boolean
}

const THUMBNAIL_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])

/** The thumbnail, or the space for one. Clicking it picks a new one, which is cropped to 2:1 in a popup first. */
export function ThumbnailPicker({ current, onPick, onError, disabled = false }: ThumbnailPickerProps) {
  const [dragging, setDragging] = useState(false)
  // the picked image while it's being cropped
  const [source, setSource] = useState<{ file: File; url: string }>()

  function choose(file?: File) {
    if (!file || disabled) return
    if (!file.type) {
      const type = /\.png$/i.test(file.name) ? 'image/png' : /\.jpe?g$/i.test(file.name) ? 'image/jpeg' : /\.webp$/i.test(file.name) ? 'image/webp' : /\.gif$/i.test(file.name) ? 'image/gif' : ''
      if (type) file = new File([file], file.name, { type, lastModified: file.lastModified })
    }
    if (!THUMBNAIL_TYPES.has(file.type)) {
      onError('Choose a JPEG, PNG, WebP, or GIF thumbnail.')
      return
    }
    if (file.size > MAX_IMAGE_SIZE) {
      onError('Thumbnails must be 1 MB or smaller.')
      return
    }
    onError(undefined)
    setSource({ file, url: URL.createObjectURL(file) })
  }

  function closeCrop() {
    if (source) URL.revokeObjectURL(source.url)
    setSource(undefined)
  }

  return (
    <>
      <label
        onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = disabled ? 'none' : 'copy'; if (!disabled) setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => { event.preventDefault(); event.stopPropagation(); setDragging(false); choose(event.dataTransfer.files[0]) }}
        className={`group relative block cursor-pointer rounded-xl focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-neutral-500 ${dragging ? 'ring-2 ring-taupe' : ''}`}>
        {current ? (
          <>
            <img src={current} alt="Project thumbnail" className={COVER_CLASS} />
            <span className="absolute right-3 bottom-3 inline-flex items-center gap-2 rounded-lg bg-black/60 px-3 py-2 text-sm text-white group-hover:bg-black/75">
              <ImageUp size={18} aria-hidden="true" />
              Change thumbnail
            </span>
          </>
        ) : (
          <span className="flex h-28 items-center justify-center gap-2 rounded-xl border-2 border-dashed border-neutral-300 text-sm text-neutral-600 group-hover:border-neutral-400 dark:border-neutral-700 dark:text-neutral-400">
            <ImageUp size={18} aria-hidden="true" />
            Add a thumbnail or drop an image (optional, up to 1 MB)
          </span>
        )}
        <input
          type="file"
          aria-label="Thumbnail"
          disabled={disabled}
          accept=".png,.jpg,.jpeg,.webp,.gif,image/png,image/jpeg,image/webp,image/gif"
          onChange={(event) => { choose(event.target.files?.[0]); event.target.value = '' }}
          className="sr-only"
        />
      </label>
      {/* outside the label, so clicks in the popup don't open the file picker again */}
      {source && (
        <ThumbnailCropDialog
          file={source.file}
          src={source.url}
          onCancel={closeCrop}
          onCrop={(cropped) => { closeCrop(); onPick(cropped) }}
        />
      )}
    </>
  )
}
