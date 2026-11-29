import { t } from '../i18n'
import { Check, Camera, Pill, Speaker, Sun } from './Icons'

export default function Home({ lang, state, go }) {
  const { confirmed, packs, match } = state
  const steps = [
    { page: 'rx', icon: Camera, title: 's1', desc: 's1d', done: confirmed, open: true },
    { page: 'meds', icon: Pill, title: 's2', desc: 's2d', done: !!match, open: confirmed },
    { page: 'guide', icon: Speaker, title: 's3', desc: 's3d', done: false, open: confirmed },
    { page: 'remind', icon: Sun, title: 's4', desc: 's4d', done: false, open: confirmed },
  ]
  return (
    <section>
      <h2 className="title">{t(lang, 'home_title')}</h2>
      <ol className="steps">
        {steps.map((s, i) => (
          <li key={s.page}>
            <button className={`step ${s.done ? 'is-done' : ''}`} disabled={!s.open} onClick={() => go(s.page)}>
              <span className="step-ic">{s.done ? <Check /> : <s.icon />}</span>
              <span className="step-tx"><strong>{i + 1}. {t(lang, s.title)}</strong><small>{s.open ? t(lang, s.desc) : t(lang, 'locked')}</small></span>
              <span className={`chip ${s.done ? 'ok' : ''}`}>{s.done ? t(lang, 'done') : t(lang, 'todo')}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="note">{t(lang, 'safety')}</p>
    </section>
  )
}
