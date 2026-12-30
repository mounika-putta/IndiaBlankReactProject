import { useId, useRef } from 'react'

import { LOGO_TYPES, logoError } from '@/lib/validation'

/** Logo picker with preview. `value` is a data URL ('' when there is no logo). */
export default function LogoInput({ value, error, onChange, onError, disabled }) {
  const id = useId()
  const input = useRef(null)

  const pick = (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // so choosing the same file again still fires
    if (!file) return
    const problem = logoError(file)
    if (problem) return onError(problem)
    const reader = new FileReader()
    reader.onload = () => {
      // A renamed or damaged file has the right type but cannot be shown.
      const image = new Image()
      image.onload = () => {
        onError(undefined)
        onChange(reader.result)
      }
      image.onerror = () => onError('That file could not be read as an image.')
      image.src = reader.result
    }
    reader.readAsDataURL(file)
  }

  return (
    <div className="field">
      <label htmlFor={id}>
        Business logo <span className="optional">Optional</span>
      </label>
      <div className="logo-input">
        <div className="logo-preview">
          {value ? <img src={value} alt="Logo preview" /> : <span aria-hidden="true">＋</span>}
        </div>
        <div>
          <div className="row">
            <button
              type="button"
              className="btn btn-soft"
              disabled={disabled}
              onClick={() => input.current.click()}
            >
              {value ? 'Change image' : 'Upload image'}
            </button>
            {value && !disabled && (
              <button type="button" className="btn btn-link" onClick={() => onChange('')}>
                Remove
              </button>
            )}
          </div>
          <span className="hint">PNG, JPG or WEBP, up to 2 MB.</span>
        </div>
        <input
          ref={input}
          id={id}
          className="sr-only"
          type="file"
          tabIndex={-1}
          accept={LOGO_TYPES.join(',')}
          disabled={disabled}
          onChange={pick}
        />
      </div>
      {error && (
        <span className="error" role="alert">
          {error}
        </span>
      )}
    </div>
  )
}
