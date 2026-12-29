const MAX_SIDE = 480
const MAX_FILE_BYTES = 10 * 1024 * 1024
export const IMAGE_TYPES = 'image/jpeg,image/png,image/webp'

/** Shrinks a picked photo to a small JPEG data URL, so product lists stay quick to load. */
export async function toProductImage(file) {
  if (!IMAGE_TYPES.split(',').includes(file.type))
    throw new Error('Choose a JPG, PNG or WEBP photo.')
  if (file.size > MAX_FILE_BYTES) throw new Error('The photo must be 10 MB or smaller.')
  let bitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('That photo could not be read.')
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const context = canvas.getContext('2d')
  context.fillStyle = '#fff' // transparent areas would otherwise turn black in a JPEG
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.8)
}
