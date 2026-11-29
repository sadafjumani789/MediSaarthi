import { useEffect, useState } from 'react'
import { api } from '../api'
import { t } from '../i18n'
import { Alert, Check, SLOT_ICONS } from './Icons'
import ImageDrop from './ImageDrop'

const SLOTS = ['morning', 'afternoon', 'night']

export default function Prescription({ lang, rx, setRx, confirmed, setConfirmed, go }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [demo, setDemo] = useState(false)
  const [sample, setSample] = useState(null)
  useEffect(() => { api.samples().then((s) => setSample(s.prescription)).catch(() => {}) }, [])

  const scan = async (file, sampleId) => {
    setBusy(true); setError(''); setConfirmed(false)
    try {
      const r = await api.scanRx(file, sampleId)
      setRx(r.items); setDemo(r.demo)
      if (!r.items.length) setError(t(lang, 'none_found'))
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  const edit = (id, patch) => { setConfirmed(false); setRx(rx.map((i) => (i.id === id ? { ...i, ...patch, ok: true } : i))) }
  const setSlot = (i, k, v) => edit(i.id, { pattern: Object.assign([...(i.pattern || [0, 0, 0])], { [k]: Math.max(0, Math.min(3, +v || 0)) }) })
  const needsCheck = rx.some((i) => i.flags.length && !i.ok)
  const valid = rx.length > 0 && rx.every((i) => i.name.trim())
  const confirm = async () => { await api.saveRx(rx).catch(() => {}); setConfirmed(true); go('meds') }

  return (
    <section>
      <h2 className="title">{rx.length ? t(lang, 'verify_title') : t(lang, 's1')}</h2>
      <ImageDrop lang={lang} busy={busy} onFile={scan} samples={sample ? [sample] : []} />
      {error && <p className="alert" role="alert"><Alert /> {error}</p>}
      {demo && <p className="note">{t(lang, 'demo_note')}</p>}
      {rx.length > 0 && (
        <>
          <p className="note">{t(lang, 'verify_hint')}</p>
          <ul className="rows">
            {rx.map((i) => {
              const flagged = i.flags.length > 0 && !i.ok
              return (
                <li key={i.id} className={`row ${flagged ? 'flag' : ''}`}>
                  <div className="row-head">
                    <span className={`chip ${confirmed || i.ok ? 'ok' : ''}`}>{confirmed || i.ok ? <><Check size={14} /> {t(lang, 'confirmed')}</> : t(lang, 'scanned')}</span>
                    {flagged && <span className="chip warn"><Alert size={14} /> {t(lang, 'check')}: {i.flags.map((f) => t(lang, 'flag_' + f)).join(', ')}</span>}
                  </div>
                  <div className="fields">
                    <label>{t(lang, 'f_name')}<input value={i.name} onChange={(e) => edit(i.id, { name: e.target.value })} /></label>
                    <label>{t(lang, 'f_strength')}<input
  value={i.strength || ''}
  placeholder="Enter strength (e.g. 500 mg)"
  onChange={(e) => edit(i.id, { strength: e.target.value })}
/></label>
                    <div className="slots-edit" role="group">
                      {SLOTS.map((s, k) => { const Ic = SLOT_ICONS[k]; return (
                        <label key={s} title={t(lang, s)}><Ic size={18} /><input type="number" min="0" max="3" aria-label={t(lang, s)} value={(i.pattern || [0, 0, 0])[k]} onChange={(e) => setSlot(i, k, e.target.value)} /></label>
                      ) })}
                    </div>
                    <label>{t(lang, 'f_food')}
                      <select value={i.food || ''} onChange={(e) => edit(i.id, { food: e.target.value || null })}>
                        <option value="">{t(lang, 'food_none')}</option>
                        {['after', 'before', 'empty'].map((f) => <option key={f} value={f}>{t(lang, 'food_' + f)}</option>)}
                      </select>
                    </label>
                    <label>{t(lang, 'f_days')}<input type="number" min="1" value={i.days || ''} onChange={(e) => edit(i.id, { days: +e.target.value || null })} /></label>
                  </div>
                  <div className="row-actions">
                    {flagged && <button className="btn ghost" onClick={() => edit(i.id, {})}>{t(lang, 'looks_right')}</button>}
                    <button className="btn ghost" onClick={() => { setConfirmed(false); setRx(rx.filter((x) => x.id !== i.id)) }}>{t(lang, 'remove')}</button>
                  </div>
                </li>
              )
            })}
          </ul>
          <div className="bar">
            <button className="btn ghost" onClick={() => { setConfirmed(false); setRx([...rx, { id: 'rx' + Date.now(), name: '', strength: null, pattern: [0, 0, 0], food: null, days: null, flags: ['no_schedule'], confidence: 0, ok: true }]) }}>+ {t(lang, 'add_row')}</button>
            <button className="btn big" disabled={needsCheck || !valid} onClick={confirm}>{needsCheck ? t(lang, 'needs_check') : t(lang, 'confirm')}</button>
          </div>
        </>
      )}
    </section>
  )
}
