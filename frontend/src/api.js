async function req(url, opts) {
  let res
  try { res = await fetch(url, opts) } catch { throw new Error('Cannot reach the server. Check your connection and try again.') }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
  return data
}
const json = (body) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const upload = (file, extra = {}) => {
  const fd = new FormData(); fd.append('file', file)
  Object.entries(extra).forEach(([k, v]) => v && fd.append(k, v))
  return { method: 'POST', body: fd }
}
export const api = {
  samples: () => req('/api/samples'),
  scanRx: (file, sample) => req('/api/prescription/scan', upload(file, { sample })),
  scanMed: (file, sample, names) => req('/api/medicines/scan', upload(file, { sample, names })),
  match: (prescription, packs) => req('/api/match', json({ prescription, packs })),
  explain: (items, lang) => req('/api/explain', json({ items, lang })),
  speech: async (text, lang) => {
  const res = await fetch('/api/speech', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, lang })
  })

  if (!res.ok) {
    const error = await res.json().catch(() => ({}))
    throw new Error(error.error || 'Speech generation failed')
  }

  return res.blob()
},
  ask: (question, items, lang) => req('/api/ask', json({ question, items, lang })),
  saveRx: (items) => req('/api/prescription/save', json({ items })),
  doses: (day) => req(`/api/doses?day=${day}`),
  setDose: (body) => req('/api/doses', json(body)),
}
