import { SECTIONS } from '@/lib/sections'

/** Screens a role can open (it has View on them). */
export const roleScreens = (role) => SECTIONS.map(([k]) => k).filter((k) => role?.permissions?.[k]?.view)

export const NONE = { view: false, add: false, edit: false, delete: false }
const ALL = { view: true, add: true, edit: true, delete: true }
export const ACTIONS = ['view', 'add', 'edit', 'delete']

/** What the role itself gives on every screen. */
export const rolePermissions = (role) =>
  Object.fromEntries(SECTIONS.map(([k]) => [k, role?.locked ? ALL : { ...NONE, ...(role?.permissions?.[k] ?? {}) }]))

/** What one person can do on every screen: the role, then screens switched off or opened for them, then their own permissions. */
export const effectivePermissions = (user, role) => {
  const out = rolePermissions(role)
  if (role?.locked) return out
  for (const k of user?.restrictedScreens ?? []) if (out[k]) out[k] = { ...NONE }
  for (const k of user?.grantedScreens ?? [])
    if (out[k]) out[k] = { view: true, add: true, edit: true, delete: out[k].delete }
  for (const [k, p] of Object.entries(user?.permissionOverrides ?? {})) if (out[k]) out[k] = { ...NONE, ...p }
  return out
}

/** Screens one person can open. */
export const screensFor = (user, role) => {
  const eff = effectivePermissions(user, role)
  return SECTIONS.map(([k]) => k).filter((k) => eff[k].view)
}

const same = (a, b) => ACTIONS.every((x) => Boolean(a?.[x]) === Boolean(b?.[x]))
/** Screens where a person's permissions differ from their role. */
export const differing = (role, effective) => {
  const base = rolePermissions(role)
  return SECTIONS.map(([k]) => k).filter((k) => !same(base[k], effective[k]))
}
/** The per-person permissions to store: only the screens that differ from the role. */
export const toOverrides = (role, effective) =>
  Object.fromEntries(differing(role, effective).map((k) => [k, effective[k]]))

/** Ticking Add/Edit/Delete implies View; unticking View clears the rest. */
export const togglePermission = (perms, section, action) => {
  const cur = { ...NONE, ...(perms[section] ?? {}) }
  const value = !cur[action]
  return {
    ...perms,
    [section]: {
      ...cur,
      [action]: value,
      ...(value && action !== 'view' ? { view: true } : {}),
      ...(!value && action === 'view' ? { add: false, edit: false, delete: false } : {}),
    },
  }
}

/** Turns the ticked screens back into what the API stores: role screens switched off, and screens added beyond the role. */
export const toAccess = (role, checked) => {
  const inRole = roleScreens(role)
  return {
    restrictedScreens: inRole.filter((k) => !checked.includes(k)),
    grantedScreens: checked.filter((k) => !inRole.includes(k)),
  }
}

/** What a role lets someone do on one screen, e.g. "View, Add, Edit". */
export const abilities = (perm) =>
  ['view', 'add', 'edit', 'delete']
    .filter((a) => perm?.[a])
    .map((a) => a[0].toUpperCase() + a.slice(1))
    .join(', ')
