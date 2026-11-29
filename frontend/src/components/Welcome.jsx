import { LANGS, t } from '../i18n'
import { Pill } from './Icons'

export default function Welcome({ lang, onPick }) {
  return (
    <main className="welcome">
      <div className="brand"><Pill size={40} /><h1>MediSaarthi</h1></div>
      <p className="lead">{t(lang || 'en', 'tagline')}</p>
      <h2>{t(lang || 'en', 'pick')}</h2>
      <div className="langs">
        {LANGS.map((l) => (
          <button key={l.code} className="lang" lang={l.code} onClick={() => onPick(l.code)}>{l.native}</button>
        ))}
      </div>
    </main>
  )
}
