import { useState } from 'react'
import { api } from '../api'
import { t } from '../i18n'
import { canListen, speak, stopSpeaking, useListen } from '../hooks/useSpeech'
import { Alert, Mic } from './Icons'

export default function Assistant({ lang, items }) {
  const [log, setLog] = useState([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)

  const send = async (q) => {
    q = q.trim(); if (!q) return
    setText(''); setBusy(true); stopSpeaking()
    setLog((l) => [...l, { who: 'me', text: q }])
    try {
      const { answer } = await api.ask(q, items, lang)
      setLog((l) => [...l, { who: 'bot', text: answer }]); speak(answer, lang)
    } catch (e) { setLog((l) => [...l, { who: 'err', text: e.message }]) } finally { setBusy(false) }
  }
  const { listening, start, stop } = useListen(lang, send)

  return (
    <section className="assistant">
      <h2 className="title">{t(lang, 'ask_title')}</h2>
      <div className="mic-wrap">
        <button className={`mic ${listening ? 'live' : ''}`} disabled={!canListen || busy} onClick={listening ? stop : start} aria-label={t(lang, 'tap')}>
          <Mic size={56} />
        </button>
        <p>{!canListen ? t(lang, 'no_mic') : listening ? t(lang, 'listening') : t(lang, 'tap')}</p>
      </div>
      <div className="chips">{['q1', 'q2', 'q3'].map((q) => <button key={q} className="btn ghost" onClick={() => send(t(lang, q))}>{t(lang, q)}</button>)}</div>
      <ul className="chat" aria-live="polite">
        {log.map((m, i) => <li key={i} className={`msg ${m.who}`} lang={lang}>{m.who === 'err' && <Alert size={16} />} {m.text}</li>)}
      </ul>
      <div className="ask-row">
        <input value={text} placeholder={t(lang, 'type_q')} lang={lang} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send(text)} />
        <button className="btn" disabled={busy} onClick={() => send(text)}>{t(lang, 'send')}</button>
      </div>
      {!items.length && <p className="note">{t(lang, 'nothing')}</p>}
    </section>
  )
}
