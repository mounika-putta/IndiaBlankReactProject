/** The business logo on documents, or its initial when no logo has been uploaded. */
export default function BusinessMark({ business }) {
  return business.logo ? (
    <img className="doc-logo" src={business.logo} alt="Business logo" />
  ) : (
    <span className="logo-mark" style={{ background: 'var(--primary)', color: '#fff' }}>
      {(business.name || 'B')[0].toUpperCase()}
    </span>
  )
}
