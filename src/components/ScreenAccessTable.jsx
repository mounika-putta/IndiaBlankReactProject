import { abilities, roleScreens } from '@/lib/screens'
import { SECTIONS } from '@/lib/sections'

/** One row per screen: what the role allows, and a tick for whether this person can open it. */
export default function ScreenAccessTable({ role, checked, editing, locked, onToggle }) {
  const inRoleKeys = roleScreens(role)
  return (
    <div className="rm-matrix-wrap">
      <table className="rm-matrix um-screens" aria-label="Screens">
        <thead>
          <tr>
            <th scope="col">Screen</th>
            <th scope="col">What the role allows</th>
            <th scope="col">Access</th>
          </tr>
        </thead>
        <tbody>
          {SECTIONS.map(([key, label]) => (
            <tr key={key}>
              <th scope="row">{label}</th>
              <td className="um-abilities">
                {inRoleKeys.includes(key) ? (
                  abilities(role?.permissions?.[key])
                ) : (
                  <span className="hint">Added for this person</span>
                )}
              </td>
              <td>
                <label className="rm-check">
                  <input
                    type="checkbox"
                    disabled={!editing || locked}
                    checked={checked.includes(key)}
                    onChange={() => onToggle(key)}
                    aria-label={`${label} screen`}
                  />
                </label>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
