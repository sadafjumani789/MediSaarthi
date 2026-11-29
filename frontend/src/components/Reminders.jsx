import { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { t } from '../i18n'
import { speak } from '../hooks/useSpeech'
import { SLOT_ICONS } from './Icons'

const SLOTS = ['morning', 'afternoon', 'night']
const today = () => new Date().toISOString().slice(0, 10)
const load = () => { try { return JSON.parse(localStorage.getItem('ms_times')) } catch { return null } }

export default function Reminders({ lang, items, packs, match }) {
  const [times, setTimes] = useState(load() || { morning: '08:00', afternoon: '14:00', night: '21:00' })
  const [done, setDone] = useState([])
  const [voice, setVoice] = useState(false)
  const fired = useRef(new Set())
  const day = today()
  useEffect(() => { api.doses(day).then((r) => setDone(r.done)).catch(() => {}) }, [day])
  useEffect(() => localStorage.setItem('ms_times', JSON.stringify(times)), [times])

  const due = (k) => items.filter((i) => (i.pattern || [0, 0, 0])[k])
  const say = (k) => speak(t(lang, 'remind_say', { meds: due(k).map((i) => `${i.name} ${i.strength || ''}`).join(', ') }), lang)

  useEffect(() => {
    if (!voice) return
    const id = setInterval(() => {
      const hm = new Date().toTimeString().slice(0, 5)
      SLOTS.forEach((s, k) => {
        const key = `${day}-${s}`
        if (times[s] === hm && !fired.current.has(key) && due(k).some((i) => !done.includes(`${i.name}|${s}`))) { fired.current.add(key); say(k) }
      })
    }, 15000)
    return () => clearInterval(id)
  })

  const toggle = async (med, slot) => {
    const key = `${med}|${slot}`, on = !done.includes(key)
    setDone(on ? [...done, key] : done.filter((x) => x !== key))
    api.setDose({ day, med, slot, done: on }).catch(() => {})
  }
  const packOf = (id) => packs.find((p) => p.id === match?.results.find((r) => r.id === id)?.pack_id)
  if (!items.length) return <section><h2 className="title">{t(lang, 'remind_title')}</h2><p className="note">{t(lang, 'nothing')}</p></section>

  return (
    <section>
      <h2 className="title">{t(lang, 'remind_title')}</h2>
      <label className="toggle"><input type="checkbox" checked={voice} onChange={(e) => setVoice(e.target.checked)} /> {t(lang, 'remind_voice')}</label>
      {SLOTS.map((s, k) => { const Ic = SLOT_ICONS[k]; const list = due(k); if (!list.length) return null; return (
        <div key={s} className="slot-block">
          <div className="slot-head">
            <h3><Ic /> {t(lang, s)}</h3>
            <input type="time" value={times[s]} onChange={(e) => setTimes({ ...times, [s]: e.target.value })} aria-label={t(lang, s)} />
            <button className="btn ghost" onClick={() => say(k)}>{t(lang, 'test_remind')}</button>
          </div>
          <ul className="rows compact">
            {list.map((i) => { const ok = done.includes(`${i.name}|${s}`); const pk = packOf(i.id); return (
              <li key={i.id} className={`row ${ok ? 'taken' : ''}`}>
                {pk && <img className="thumb" src={pk.url} alt="" />}
                <div><strong>{i.name} {i.strength}</strong>{i.food && <small>{t(lang, 'food_' + i.food)}</small>}</div>
                <label className="check"><input type="checkbox" checked={ok} onChange={() => toggle(i.name, s)} /> {t(lang, 'mark')}</label>
              </li>) })}
          </ul>
        </div>) })}
    </section>
  )
}
