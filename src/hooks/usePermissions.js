import { useSelector } from 'react-redux'

/**
 * Role based access (BR-14, BR-20). The API sends the signed-in user's permissions with the session,
 * and enforces the same rules on every request. This hook only decides what to show.
 * can(section, action = 'view') where action is view | add | edit | delete.
 */
export default function usePermissions() {
  const user = useSelector((s) => s.auth.user)
  const can = (section, action = 'view') => Boolean(user?.permissions?.[section]?.[action])
  return { can, role: user?.role }
}
