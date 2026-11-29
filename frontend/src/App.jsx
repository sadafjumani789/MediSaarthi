import { useEffect, useMemo, useState } from 'react'
import { api } from './api'
import { LANGS, t } from './i18n'
import { stopSpeaking } from './hooks/useSpeech'
import Welcome from './components/Welcome'
import Home from './components/Home'
import Prescription from './components/Prescription'
import Medicines from './components/Medicines'
import Guide from './components/Guide'
import Assistant from './components/Assistant'
import Reminders from './components/Reminders'
import { Mic, Pill } from './components/Icons'

const NAV = [['home', 'nav_home'], ['rx', 'nav_rx'], ['meds', 'nav_meds'], ['guide', 'nav_guide'], ['remind', 'nav_remind']]

export default function App() {
  const [lang, setLang] = useState(localStorage.getItem('ms_lang'))
  const [page, setPage] = useState('home')
  const [rx, setRx] = useState([])
  const [confirmed, setConfirmed] = useState(false)
  const [packs, setPacks] = useState([])
  const [match, setMatch] = useState(null)

  useEffect(() => { document.documentElement.lang = lang || 'en' }, [lang])
  useEffect(() => {
    if (!confirmed || !packs.length) return setMatch(null)
    api.match(rx, packs).then(setMatch).catch(() => setMatch(null))
  }, [rx, packs, confirmed])

  const items = useMemo(() => (confirmed ? rx.map((i) => ({ ...i, status: match?.results.find((r) => r.id === i.id)?.status })) : []), [rx, confirmed, match])
  const go = (p) => { stopSpeaking(); setPage(p); window.scrollTo(0, 0) }
  const pick = (c) => { localStorage.setItem('ms_lang', c); setLang(c); setPage('home') }

  if (!lang) return <Welcome lang={null} onPick={pick} />
  const shared = { lang, go }
  return (
    <div className="app">
      <header className="top">
        <button className="brand sm" onClick={() => go('home')}><Pill /> MediSaarthi</button>
        <select className="langsel" value={lang} onChange={(e) => pick(e.target.value)} aria-label="Language">
          {LANGS.map((l) => <option key={l.code} value={l.code}>{l.native}</option>)}
        </select>
      </header>
      <nav className="tabs">
        {NAV.map(([p, k]) => <button key={p} className={page === p ? 'on' : ''} aria-current={page === p} onClick={() => go(p)}>{t(lang, k)}</button>)}
      </nav>
      <main className="page">
        {page === 'home' && <Home {...shared} state={{ confirmed, packs, match }} />}
        {page === 'rx' && <Prescription {...shared} rx={rx} setRx={setRx} confirmed={confirmed} setConfirmed={setConfirmed} />}
        {page === 'meds' && <Medicines {...shared} rx={rx} confirmed={confirmed} packs={packs} setPacks={setPacks} match={match} />}
        {page === 'guide' && <Guide {...shared} items={items} packs={packs} match={match} />}
        {page === 'ask' && <Assistant {...shared} items={items} />}
        {page === 'remind' && <Reminders {...shared} items={items} packs={packs} match={match} />}
      </main>
      {page !== 'ask' && <button className="fab" onClick={() => go('ask')}><Mic size={28} /><span>{t(lang, 'nav_ask')}</span></button>}
    </div>
  )
}
