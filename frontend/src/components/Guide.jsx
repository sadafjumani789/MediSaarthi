import { useEffect, useState, useRef } from 'react'
import { api } from '../api'
import { t } from '../i18n'
import { hasVoice, speak, stopSpeaking } from '../hooks/useSpeech'
import { Alert, Pill, SLOT_ICONS, Speaker } from './Icons'
import { STATUS_CLASS } from './Medicines'

const SLOTS = ['morning', 'afternoon', 'night']

// The memorable element: a three-slot dose dial replaces reading "1-0-1".
export function DoseDial({ lang, pattern }) {
  return (
    <div className="dial" role="list">
      {SLOTS.map((s, k) => { const Ic = SLOT_ICONS[k]; const n = (pattern || [0, 0, 0])[k]; return (
        <div key={s} role="listitem" className={`dial-slot ${n ? 'on' : ''}`} aria-label={`${t(lang, s)}: ${n}`}>
          <span className="dial-ic"><Ic size={30} />{n > 1 && <b>×{n}</b>}</span>
          <small>{t(lang, s)}</small>
        </div>
      ) })}
    </div>
  )
}

export default function Guide({ lang, items, packs, match, go }) {
  const [texts, setTexts] = useState(null)
  const [playing, setPlaying] = useState(null)
  const sig = JSON.stringify(items.map((i) => [i.id, i.status]))
  useEffect(() => { setTexts(null); items.length && api.explain(items, lang).then(setTexts).catch(() => {}) }, [lang, sig])
  if (!items.length) return <section><button className="btn" onClick={() => go('rx')}>{t(lang, 's1')}</button></section>

 
const audioRef = useRef(null)
const audioUrlRef = useRef(null)

const stopAudio = () => {
  if (audioRef.current) {
    audioRef.current.pause()
    audioRef.current = null
  }

  if (audioUrlRef.current) {
    URL.revokeObjectURL(audioUrlRef.current)
    audioUrlRef.current = null
  }

  stopSpeaking()
  setPlaying(null)
}

const play = async (key, text) => {
  if (playing === key) {
    stopAudio()
    return
  }

  stopAudio()
  setPlaying(key)

  // Keep the existing browser voice for English.
  if (lang === 'en') {
    speak(text, lang, () => setPlaying(null))
    return
  }

  try {
    const blob = await api.speech(text, lang)
    const url = URL.createObjectURL(blob)
    audioUrlRef.current = url

    const audio = new Audio(url)
    audioRef.current = audio

    audio.onended = stopAudio
    audio.onerror = () => {
      stopAudio()
      alert('Unable to play the audio. Please try again.')
    }

    await audio.play()
  } catch (error) {
    stopAudio()
    alert(error.message || 'Unable to generate speech.')
  }
}

  const packOf = (id) => packs.find((p) => p.id === match?.results.find((r) => r.id === id)?.pack_id)
  const textOf = (id) => texts?.items.find((x) => x.id === id)?.text

  return (
    <section>
      <div className="title-row">
        <h2 className="title">{t(lang, 'guide_title')}</h2>
        <button className="btn" disabled={!texts} onClick={() => play('all', texts.text)}><Speaker /> {playing === 'all' ? t(lang, 'stop') : t(lang, 'read_all')}</button>
      </div>
      {lang !== 'en' && !hasVoice(lang) && <p className="note">{t(lang, 'no_voice')}</p>}
      <ul className="cards">
        {items.map((i) => { const pack = packOf(i.id); const text = textOf(i.id); return (
          <li key={i.id} className={`card status-${STATUS_CLASS[i.status] || 'none'}`}>
            <div className="card-top">
              {pack ? <img src={pack.url} alt={`${i.name} pack`} /> : <span className="noimg"><Pill size={32} /></span>}
              <div>
                <h3>{i.name} <span>{i.strength}</span></h3>
                <div className="meta">
                  {i.food && <span className="chip">{t(lang, 'food_' + i.food)}</span>}
                  {i.days && <span className="chip">{t(lang, 'days_n', { n: i.days })}</span>}
                  {i.status && <span className={`chip ${STATUS_CLASS[i.status]}`}>{i.status !== 'matched' && <Alert size={14} />} {t(lang, 'st_' + i.status)}</span>}
                </div>
              </div>
            </div>
            <DoseDial lang={lang} pattern={i.pattern} />
            {text && <p className="say" lang={lang}>{text}</p>}
            <button className="btn ghost" disabled={!text} onClick={() => play(i.id, text)}><Speaker /> {playing === i.id ? t(lang, 'stop') : t(lang, 'read')}</button>
          </li>
        ) })}
      </ul>
      <p className="note">{t(lang, 'safety')}</p>
    </section>
  )
}
