/** Role names are unique per workspace, ignoring capital letters and extra spaces. */
export const roleKey = (name) => String(name ?? '').trim().replace(/\s+/g, ' ').toLowerCase()

/** Keeps the first role of each name, so a duplicate never appears twice in a list. */
export const uniqueRoles = (roles) => {
  const seen = new Set()
  return roles.filter((r) => {
    const key = roleKey(r.name)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
