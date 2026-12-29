import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { ChipGroup, Field } from '@/components/ui'
import usePermissions from '@/hooks/usePermissions'
import { saveSettings } from '@/store/slices/settingsSlice'

const TYPES = ['Retail', 'Services', 'Beauty', 'Food', 'Online store', 'Other']

function Switch({ settings, dispatch, field, label, hint, disabled }) {
  return (
    <label
      className="switch"
      aria-label={label}
      style={{ display: 'flex', alignItems: 'flex-start' }}
    >
      <input
        type="checkbox"
        checked={settings[field]}
        disabled={disabled}
        onChange={(e) => dispatch(saveSettings({ changes: { [field]: e.target.checked } }))}
      />
      <span>
        <strong>{label}</strong>
        <span className="hint" style={{ display: 'block' }}>
          {hint}
        </span>
      </span>
    </label>
  )
}

/** Business details are all optional and never block normal use (BR-02, BR-19). */
export default function SettingsPage() {
  const dispatch = useDispatch()
  const settings = useSelector((s) => s.settings)
  const { can } = usePermissions()
  const canEdit = can('team', 'edit') // only the owner / admins change business-wide settings
  // Edits are kept locally until saved; until then the form shows what the API returned.
  const [edits, setEdits] = useState(null)
  const biz = edits ?? settings.business
  const patch = (p) => setEdits({ ...biz, ...p })

  const save = (e) => {
    e.preventDefault()
    dispatch(saveSettings({ changes: { business: biz }, message: 'Business details saved' }))
      .unwrap()
      .then(() => setEdits(null))
      .catch(() => {})
  }

  return (
    <div className="two-col">
      <form className="card" onSubmit={save}>
        {!canEdit && (
          <p className="hint" style={{ marginBottom: 12 }}>
            Only the business owner can change these details.
          </p>
        )}
        <h2>Business details (optional)</h2>
        <Field label="Business name">
          {(id) => (
            <input
              id={id}
              className="input"
              value={biz.name}
              onChange={(e) => patch({ name: e.target.value })}
            />
          )}
        </Field>
        <ChipGroup
          label="Business type"
          options={TYPES}
          value={biz.type || undefined}
          onChange={(type) => patch({ type })}
        />
        <Field label="Business address">
          {(id) => (
            <input
              id={id}
              className="input"
              value={biz.address}
              onChange={(e) => patch({ address: e.target.value })}
            />
          )}
        </Field>
        <div className="grid-2">
          <Field label="Company registration number">
            {(id) => (
              <input
                id={id}
                className="input"
                value={biz.regNumber}
                onChange={(e) => patch({ regNumber: e.target.value })}
              />
            )}
          </Field>
          <Field label="VAT number" hint="Only if you are VAT registered.">
            {(id) => (
              <input
                id={id}
                className="input"
                value={biz.vat}
                onChange={(e) => patch({ vat: e.target.value })}
              />
            )}
          </Field>
        </div>
        <button className="btn" type="submit" disabled={!canEdit}>
          Save details
        </button>
      </form>

      <aside className="stack">
        <div className="card">
          <h2>Switch on only what you need</h2>
          <Switch
            settings={settings}
            dispatch={dispatch}
            field="productList"
            disabled={!canEdit}
            label="Product list"
            hint="Keep a list of products to pick in sales."
          />
          <Switch
            settings={settings}
            dispatch={dispatch}
            field="stockCounting"
            label="Stock tracking"
            hint="Keep quantities for products you track."
            disabled={!settings.productList || !canEdit}
          />
          {settings.productList && settings.stockCounting && (
            <fieldset disabled={!canEdit} style={{ border: 0, padding: 0, margin: 0 }}>
              <ChipGroup
                label="Reduce stock when"
                options={['Sale is saved', 'Sale is paid']}
                value={settings.stockDeductWhen === 'Paid' ? 'Sale is paid' : 'Sale is saved'}
                onChange={(v) =>
                  dispatch(
                    saveSettings({
                      changes: { stockDeductWhen: v === 'Sale is paid' ? 'Paid' : 'Saved' },
                    }),
                  )
                }
              />
              <ChipGroup
                label="If there is not enough stock"
                options={['Warn only', 'Block the sale']}
                value={settings.blockInsufficientStock ? 'Block the sale' : 'Warn only'}
                onChange={(v) =>
                  dispatch(
                    saveSettings({ changes: { blockInsufficientStock: v === 'Block the sale' } }),
                  )
                }
              />
            </fieldset>
          )}
          <Switch
            settings={settings}
            dispatch={dispatch}
            field="quotesModule"
            disabled={!canEdit}
            label="Quotes & invoices"
            hint="Create quotations and invoices when you need them."
          />
          <p className="hint">
            Service business? Leave products and stock off. Switched-off modules are hidden from the
            menu.
          </p>
        </div>
        <div className="card">
          <h2>Help & support</h2>
          <p className="hint">
            Need a hand? Email support@smme-manager.example or check the quick tips on each screen.
          </p>
        </div>
      </aside>
    </div>
  )
}
