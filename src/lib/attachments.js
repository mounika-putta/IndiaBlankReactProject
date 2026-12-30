/** Receipt / attachment rules. Keep in step with the API (Core/AttachmentService.cs). */
export const ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,application/pdf'
export const MAX_FILES = 5
const MAX_BYTES = 5 * 1024 * 1024
// All new files are sent in one request, which the server limits in size.
const MAX_NEW_BYTES = 10 * 1024 * 1024

/** Why these files can't be added, or '' when they can. */
export const attachmentError = (files, current) => {
  if (current.length + files.length > MAX_FILES) return `You can attach up to ${MAX_FILES} files.`
  if (files.some((f) => !ACCEPT.split(',').includes(f.type)))
    return 'Attach a photo (JPG, PNG, WEBP, GIF) or a PDF.'
  if (files.some((f) => f.size === 0 || f.size > MAX_BYTES))
    return 'Each file must be 5 MB or smaller.'
  const unsaved = [...current.filter((a) => a.file), ...files]
  if (unsaved.reduce((n, f) => n + f.size, 0) > MAX_NEW_BYTES)
    return 'Add up to 10 MB at a time. Save, then add the rest.'
  return ''
}

const readBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.onerror = () => reject(new Error('Could not read the file.'))
    reader.readAsDataURL(file)
  })

/** An attachment that has been picked but not yet saved. */
export const toPending = async (file) => ({
  key: `${file.name}-${file.size}-${Math.random()}`,
  fileName: file.name,
  contentType: file.type,
  size: file.size,
  data: await readBase64(file),
  file,
})

export const fileSize = (bytes) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`
