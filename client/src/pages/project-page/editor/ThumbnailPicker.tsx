import { useEffect, useState } from 'react'
import { ImageUp } from 'lucide-react'
import { MAX_IMAGE_SIZE } from '../../../projects/media.ts'
import { COVER_CLASS } from '../ProjectLayout.tsx'

type ThumbnailPickerProps = {
  // the saved thumbnail, shown until a new one is picked
  current?: string
  onPick: (file: File) => void
  onError: (message: string | undefined) => void
}

const THUMBNAIL_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])

/** The thumbnail, or the space for one. Clicking it picks a new one, which shows right away. */
export function ThumbnailPicker({ current, onPick, onError }: ThumbnailPickerProps) {
  const [preview, setPreview] = useState<string>()

  // frees the picked thumbnail's preview once it's replaced or the editor closes
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  function choose(file?: File) {
    if (!file) return
    if (!THUMBNAIL_TYPES.has(file.type)) {
      onError('Choose a JPEG, PNG, WebP, or GIF thumbnail.')
      return
    }
    if (file.size > MAX_IMAGE_SIZE) {
      onError('Thumbnails must be 1 MB or smaller.')
      return
    }
    onError(undefined)
    setPreview(URL.createObjectURL(file))
    onPick(file)
  }

  const cover = preview ?? current

  return (
    <label className="group relative block cursor-pointer rounded-xl focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-neutral-500">
      {cover ? (
        <>
          <img src={cover} alt="Project thumbnail" className={COVER_CLASS} />
          <span className="absolute right-3 bottom-3 inline-flex items-center gap-2 rounded-lg bg-black/60 px-3 py-2 text-sm text-white group-hover:bg-black/75">
            <ImageUp size={18} aria-hidden="true" />
            Change thumbnail
          </span>
        </>
      ) : (
        <span className="flex h-28 items-center justify-center gap-2 rounded-xl border-2 border-dashed border-neutral-300 text-sm text-neutral-600 group-hover:border-neutral-400 dark:border-neutral-700 dark:text-neutral-400">
          <ImageUp size={18} aria-hidden="true" />
          Add a thumbnail (optional, up to 1 MB)
        </span>
      )}
      <input
        type="file"
        aria-label="Thumbnail"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(event) => choose(event.target.files?.[0])}
        className="sr-only"
      />
    </label>
  )
}
