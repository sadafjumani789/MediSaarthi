import { useEffect, useRef, useState } from 'react'

export const LOCALE = { en: 'en-IN', hi: 'hi-IN', gu: 'gu-IN', mr: 'mr-IN' }
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null
const Recognition = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null

export const canListen = !!Recognition
export const canSpeak = !!synth
export const hasVoice = (lang) => !!synth && synth.getVoices().some((v) => v.lang.toLowerCase().startsWith(lang))

export function speak(text, lang, onEnd) {
  if (!synth) return onEnd?.()
  synth.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = LOCALE[lang]
  u.voice = synth.getVoices().find((v) => v.lang.replace('_', '-').toLowerCase() === LOCALE[lang].toLowerCase()) || null
  u.rate = 0.9
  u.onend = u.onerror = () => onEnd?.()
  synth.speak(u)
}
export const stopSpeaking = () => synth?.cancel()

export function useListen(lang, onText) {
  const [listening, setListening] = useState(false)
  const ref = useRef(null)
  useEffect(() => () => ref.current?.abort(), [])
  const start = () => {
    if (!Recognition) return
    const r = new Recognition()
    r.lang = LOCALE[lang]; r.interimResults = false; r.maxAlternatives = 1
    r.onresult = (e) => onText(e.results[0][0].transcript)
    r.onend = r.onerror = () => setListening(false)
    ref.current = r; setListening(true); r.start()
  }
  const stop = () => ref.current?.stop()
  return { listening, start, stop }
}
