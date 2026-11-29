import { useRef } from 'react'
import { t } from '../i18n'
import { Camera } from './Icons'

// Reusable: camera/upload button + optional demo-sample buttons. Calls onFile(file, sampleId).
export default function ImageDrop({ lang, onFile, busy, samples = [] }) {
  const input = useRef(null)
  const useSample = async (s) => {
    const blob = await (await fetch(s.url)).blob()
    onFile(new File([blob], `${s.id}.png`, { type: 'image/png' }), s.id)
  }
  return (
    <div className="drop">
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" capture="environment" hidden
        onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; f && onFile(f, null) }} />
      <button className="btn big" disabled={busy} onClick={() => input.current.click()}>
        <Camera /> {busy ? t(lang, 'scanning') : t(lang, 'take_photo')}
      </button>
      {samples.length > 0 && (
        <div className="samples">
          <span>{t(lang, 'samples_note')}</span>
          {samples.map((s) => (
            <button key={s.id} className="btn ghost" disabled={busy} onClick={() => useSample(s)}>{t(lang, 'sample')}{s.label ? `: ${s.label}` : ''}</button>
          ))}
        </div>
      )}
    </div>
  )
}
