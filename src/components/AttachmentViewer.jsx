import { useEffect, useState } from 'react'

/**
 * Shows a photo or PDF on top of the screen.
 * `load` returns a Blob: saved files come from the API, unsaved ones from the picked file.
 */
export default function AttachmentViewer({ fileName, contentType, load, onClose }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let objectUrl = ''
    let closed = false
    Promise.resolve(load())
      .then((blob) => {
        if (closed) return
        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
      })
      .catch((e) => !closed && setError(e.message))
    return () => {
      closed = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [load])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <dialog open className="modal-backdrop" aria-modal="true" aria-label={fileName}>
      <div className="modal card">
        <div className="row-between">
          <h2 className="file-name">{fileName}</h2>
          <div className="row">
            {url && (
              <a className="btn btn-ghost" href={url} download={fileName}>
                Download
              </a>
            )}
            <button type="button" className="btn" onClick={onClose} autoFocus>
              Close
            </button>
          </div>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {!url && !error && <p className="hint">Loading…</p>}
        {url &&
          (contentType === 'application/pdf' ? (
            <iframe className="modal-file" src={url} title={fileName} />
          ) : (
            <img className="modal-image" src={url} alt={fileName} />
          ))}
      </div>
    </dialog>
  )
}
