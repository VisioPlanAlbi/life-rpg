// Spracherkennung direkt im Browser (Safari/Chrome: webkitSpeechRecognition).
// Muss aus einem Tipp heraus gestartet werden, sonst blockiert iOS das Mikrofon.
import { useEffect, useState } from 'preact/hooks';

const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
export const speechSupported = !!SR;

const s = { text: '', listening: false, error: null };
const subs = new Set();
const emit = () => subs.forEach(f => f());
let rec = null;

export function startListening(base = '') {
  if (!SR) return false;
  try { rec?.abort(); } catch {}
  rec = new SR();
  rec.lang = 'de-DE';
  rec.continuous = true;
  rec.interimResults = true;
  const prefix = base.trim();
  rec.onresult = e => {
    const spoken = Array.from(e.results).map(r => r[0].transcript.trim()).filter(Boolean).join(' ');
    s.text = [prefix, spoken].filter(Boolean).join(' ');
    emit();
  };
  rec.onerror = e => { if (e.error !== 'aborted' && e.error !== 'no-speech') s.error = e.error; emit(); };
  rec.onend = () => { s.listening = false; emit(); };
  try {
    rec.start();
    Object.assign(s, { text: prefix, listening: true, error: null });
  } catch (err) {
    Object.assign(s, { listening: false, error: String(err.message || err) });
  }
  emit();
  return s.listening;
}

export function stopListening() { try { rec?.stop(); } catch {} }
export function resetSpeech() { try { rec?.abort(); } catch {} Object.assign(s, { text: '', listening: false, error: null }); emit(); }

export function useSpeech() {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force(x => x + 1); subs.add(f); return () => subs.delete(f); }, []);
  return s;
}

export function speechErrorText(code) {
  if (code === 'not-allowed' || code === 'service-not-allowed')
    return 'Mikrofon nicht erlaubt. iPhone/iPad: Einstellungen → Allgemein → Tastatur → „Diktierfunktion“ an, und beim Nachfragen „Erlauben“ tippen.';
  if (code === 'network') return 'Spracherkennung braucht gerade Internet.';
  if (code === 'audio-capture') return 'Kein Mikrofon gefunden.';
  return `Spracherkennung fehlgeschlagen (${code}). Du kannst stattdessen das Mikrofon der Tastatur nutzen.`;
}
