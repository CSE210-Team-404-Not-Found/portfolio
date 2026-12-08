import { MAX_IMAGE_SIZE } from '../../../projects/media.ts'

// where the 2:1 frame sits on the image, the same controls body images use:
// x and y are 0 to 100 like object-position, zoom is 1 to 3
export type ThumbnailCrop = { x: number; y: number; zoom: number }

export const THUMBNAIL_RATIO = 2
// wide enough for the project page cover on a big screen
const MAX_WIDTH = 2000

/** The part of a width × height image that the crop frame shows, in image pixels. */
export function cropRect(width: number, height: number, { x, y, zoom }: ThumbnailCrop) {
  // the biggest 2:1 box that fits, which is what object-cover shows at zoom 1
  const coverWidth = Math.min(width, height * THUMBNAIL_RATIO)
  const coverHeight = coverWidth / THUMBNAIL_RATIO
  const coverLeft = (width - coverWidth) * (x / 100)
  const coverTop = (height - coverHeight) * (y / 100)
  // zooming scales around the same point, like transform-origin in the preview
  const cropWidth = coverWidth / zoom
  const cropHeight = coverHeight / zoom
  return {
    left: coverLeft + (coverWidth - cropWidth) * (x / 100),
    top: coverTop + (coverHeight - cropHeight) * (y / 100),
    width: cropWidth,
    height: cropHeight,
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't crop the image."))), type, quality),
  )
}

const EXTENSIONS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }

/** Cuts the crop out of the image as a new file, small enough to upload as a thumbnail. */
export async function cropThumbnail(file: File, crop: ThumbnailCrop): Promise<File> {
  const image = await createImageBitmap(file)
  const rect = cropRect(image.width, image.height, crop)
  const scale = Math.min(1, MAX_WIDTH / rect.width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(rect.width * scale))
  canvas.height = Math.max(1, Math.round(rect.height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error("Couldn't crop the image.")
  const draw = () => context.drawImage(image, rect.left, rect.top, rect.width, rect.height, 0, 0, canvas.width, canvas.height)
  draw()

  // keeps the file's own format; a gif becomes a still png
  let blob = await toBlob(canvas, file.type === 'image/jpeg' || file.type === 'image/webp' ? file.type : 'image/png', 0.9)
  if (blob.size > MAX_IMAGE_SIZE) {
    // a big png: jpeg is much smaller, with white behind anything transparent
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    draw()
    blob = await toBlob(canvas, 'image/jpeg', 0.85)
  }
  image.close()
  if (blob.size > MAX_IMAGE_SIZE) throw new Error('The cropped thumbnail is still over 1 MB. Try a smaller image.')

  const name = `${file.name.replace(/\.[^.]*$/, '')}.${EXTENSIONS[blob.type] ?? 'png'}`
  return new File([blob], name, { type: blob.type })
}
