import { useEffect, useState } from 'react'
import { api } from '../api'
import { t } from '../i18n'
import { Alert, Check } from './Icons'
import ImageDrop from './ImageDrop'

export const STATUS_CLASS = { matched: 'ok', dosage_mismatch: 'bad', missing: 'bad', uncertain: 'warn', unprescribed: 'warn' }

export default function Medicines({ lang, rx, confirmed, packs, setPacks, match, go }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [samples, setSamples] = useState([])
  useEffect(() => { api.samples().then((s) => setSamples(s.packs)).catch(() => {}) }, [])
  if (!confirmed) return <section><p className="alert"><Alert /> {t(lang, 'need_rx')}</p><button className="btn" onClick={() => go('rx')}>{t(lang, 'nav_rx')}</button></section>

  const scan = async (file, sampleId) => {
    setBusy(true); setError('')
    try {
      const r = await api.scanMed(file, sampleId, rx.map((i) => i.name).join(','))
      setPacks([...packs, { id: 'p' + Date.now(), url: URL.createObjectURL(file), detected: r.detected }])
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  const byId = Object.fromEntries((match?.results || []).map((r) => [r.id, r]))

  return (
    <section>
      <h2 className="title">{t(lang, 'meds_title')}</h2>
      <p className="note">{t(lang, 'meds_hint')}</p>
      <ImageDrop lang={lang} busy={busy} onFile={scan} samples={samples} />
      {error && <p className="alert" role="alert"><Alert /> {error}</p>}
      <ul className="packs">
        {packs.map((p) => (
          <li key={p.id} className="pack">
            <img src={p.url} alt="" />
            <div>
              {p.detected.length ? p.detected.map((d) => <strong key={d.name}>{d.name} {d.strength}</strong>) : <span className="warn-text">{t(lang, 'no_name')}</span>}
              <button className="link" onClick={() => setPacks(packs.filter((x) => x.id !== p.id))}>{t(lang, 'remove')}</button>
            </div>
          </li>
        ))}
      </ul>
      {match && (
        <>
          <ul className="rows compact">
            {rx.map((i) => { const r = byId[i.id]; return (
              <li key={i.id} className={`row status-${STATUS_CLASS[r?.status]}`}>
                <div><strong>{i.name} {i.strength}</strong>
                  {r?.pack_strength && <small>{t(lang, 'bought')}: {r.pack_strength} · {t(lang, 'prescribed')}: {i.strength || '–'}</small>}</div>
                <span className={`chip ${STATUS_CLASS[r?.status]}`}>{r?.status === 'matched' ? <Check size={14} /> : <Alert size={14} />} {t(lang, 'st_' + r?.status)}</span>
              </li>) })}
            {match.extra.map((x) => (
              <li key={x.pack_id + x.name} className="row status-warn"><strong>{x.name}</strong><span className="chip warn"><Alert size={14} /> {t(lang, 'st_unprescribed')}</span></li>
            ))}
          </ul>
          <div className="bar"><button className="btn big" onClick={() => go('guide')}>{t(lang, 'see_guide')}</button></div>
        </>
      )}
    </section>
  )
}
