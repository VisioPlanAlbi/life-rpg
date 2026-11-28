import { useState, useEffect, useRef } from 'preact/hooks';
import { html } from './common.js';
import { state, closeSheet, capture, saveTask, letGo, confirmParsed, saveGoal, saveQuest, createToken, toast, saveRoutine, deleteRoutine } from '../store.js';
import { WEEKDAYS } from '../logic.js';
import { SUPABASE_URL, SHORTCUT_NAME } from '../config.js';
import { useSpeech, speechSupported, startListening, stopListening, resetSpeech, speechErrorText, isIOS } from '../speech.js';
import { APP_VERSION } from '../version.js';

function Field({ label, children }) {
  return html`<label class="field"><span>${label}</span>${children}</label>`;
}

function AreaSelect({ value, onChange }) {
  return html`<select value=${value || ''} onChange=${e => onChange(e.target.value || null)}>
    <option value="">– kein Bereich –</option>
    ${state.data.areas.map(a => html`<option value=${a.id}>${a.icon} ${a.name}</option>`)}
  </select>`;
}

function Choice({ value, options, onChange }) {
  return html`<div class="choice">${options.map(([v, l]) => html`<button type="button" class=${`chip ${value === v ? 'on' : ''}`} onClick=${() => onChange(v)}>${l}</button>`)}</div>`;
}

// ---------- Reinlabern ----------
function CaptureSheet({ voice }) {
  const sp = useSpeech();
  const [text, setText] = useState('');
  const ref = useRef();
  // Während der Aufnahme kommt der Text aus der Spracherkennung
  useEffect(() => { if (sp.listening || sp.text) setText(sp.text); }, [sp.text, sp.listening]);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    if (!voice || !speechSupported) setTimeout(() => ref.current?.focus(), 60);
    // Startet die Spracherkennung nicht binnen 3 Sekunden: Ausweichweg anbieten
    const t = setTimeout(() => setStuck(true), 3000);
    return () => { clearTimeout(t); resetSpeech(); };
  }, []);
  const fallback = !speechSupported || !!sp.error || (stuck && !sp.started && !sp.text);
  const send = async () => { stopListening(); if (await capture(text)) { resetSpeech(); closeSheet(); } };
  const cancel = () => { resetSpeech(); closeSheet(); };
  const useKeyboard = () => { stopListening(); ref.current?.focus(); };
  return html`<div>
    <h2>🎙️ Reinlabern</h2>
    ${sp.listening && !fallback
      ? html`<div class="listening"><span class="pulse"></span> ${sp.started ? 'Ich höre zu … sprich einfach los.' : 'Mikrofon startet …'}</div>`
      : html`<p class="muted small">Mehrere Dinge in einem Satz sind okay – Claude sortiert. Du kannst den Text vor dem Senden noch ändern.</p>`}
    ${sp.error && html`<p class="warn small">${speechErrorText(sp.error)}</p>`}
    ${fallback && html`<div class="fallback">
      <div class="small">Die Spracherkennung startet hier nicht. Zwei Alternativen:</div>
      <div class="btn-row">
        <button class="btn small ghost" onClick=${useKeyboard}>⌨️ Tastatur-Mikrofon</button>
        ${isIOS && html`<a class="btn small ghost" href=${`shortcuts://run-shortcut?name=${encodeURIComponent(SHORTCUT_NAME)}`}
          onClick=${() => { resetSpeech(); closeSheet(); }}>⚡ Kurzbefehl „${SHORTCUT_NAME}“</a>`}
      </div>
    </div>`}
    <textarea ref=${ref} rows="5" placeholder="z. B. Nächste Woche Mittwoch Friseur um vier, und bis Freitag die Steuer …"
      value=${text} onInput=${e => { stopListening(); setText(e.target.value); }}
      onKeyDown=${e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) send(); }}></textarea>
    <div class="sheet-actions">
      <button class="btn ghost" onClick=${cancel}>Abbrechen</button>
      ${speechSupported && (sp.listening
        ? html`<button class="btn ghost" onClick=${stopListening}>■ Stopp</button>`
        : html`<button class="btn ghost" onClick=${() => startListening(text)}>🎙️ ${text.trim() ? 'Weiter sprechen' : 'Sprechen'}</button>`)}
      <button class="btn" disabled=${!text.trim()} onClick=${send}>In die Inbox</button>
    </div>
    <div class="diag">v${APP_VERSION} · Sprache: ${speechSupported ? 'verfügbar' : 'nicht verfügbar'} · gestartet: ${sp.started ? 'ja' : 'nein'}${sp.error ? ` · Fehler: ${sp.error}` : ''}</div>
  </div>`;
}

// ---------- Aufgabe ----------
function TaskSheet({ id, preset, parsed }) {
  const t = id ? state.data.tasks.find(x => x.id === id) : null;
  const [f, setF] = useState(() => ({ title: '', notes: '', area_id: null, due_date: '', importance: 2, effort: 'mittel', energy: 'fokus',
    quest_id: null, goal_id: null, kind: 'aufgabe', status: 'offen', ...preset, ...(t || {}) }));
  const up = (k, v) => setF(x => ({ ...x, [k]: v }));
  const quests = state.data.quests.filter(q => q.status === 'aktiv');
  if (id && !t) return html`<p>Aufgabe nicht gefunden.</p>`;
  const save = async () => {
    if (!f.title.trim()) return toast('Titel fehlt.');
    const patch = { title: f.title.trim(), notes: f.notes || null, area_id: f.area_id || null, due_date: f.due_date || null,
      importance: f.importance, effort: f.effort, energy: f.energy, quest_id: f.quest_id || null, kind: f.kind, status: f.status };
    const quest = quests.find(q => q.id === patch.quest_id);
    patch.goal_id = quest?.goal_id || f.goal_id || null;
    await saveTask(id, patch);
    if (parsed) {
      const changed = Object.fromEntries(Object.entries(patch).filter(([k, v]) => t && t[k] !== v));
      await confirmParsed(parsed, Object.keys(changed).length ? changed : null);
    }
    closeSheet();
  };
  return html`<div>
    <h2>${id ? 'Aufgabe' : 'Neue Aufgabe'}</h2>
    ${parsed && html`<p class="said">„${state.data.inbox.find(i => i.id === parsed.inbox_id)?.text || ''}“</p>`}
    <${Field} label="Titel"><input value=${f.title} onInput=${e => up('title', e.target.value)} placeholder="Was ist der nächste Schritt?" /><//>
    <${Field} label="Bereich"><${AreaSelect} value=${f.area_id} onChange=${v => up('area_id', v)} /><//>
    <div class="field-row">
      <${Field} label="Fällig"><input type="date" value=${f.due_date || ''} onInput=${e => up('due_date', e.target.value)} /><//>
      <${Field} label="Art"><select value=${f.kind} onChange=${e => up('kind', e.target.value)}>
        <option value="aufgabe">Aufgabe</option><option value="idee">Idee</option><option value="notiz">Notiz</option></select><//>
    </div>
    <${Field} label="Wichtigkeit"><${Choice} value=${f.importance} onChange=${v => up('importance', v)} options=${[[1, 'Nice to have'], [2, 'Wichtig'], [3, 'Sehr wichtig']]} /><//>
    <${Field} label="Aufwand"><${Choice} value=${f.effort} onChange=${v => up('effort', v)} options=${[['kurz', '< 30 Min.'], ['mittel', '30–90 Min.'], ['lang', '> 90 Min.']]} /><//>
    <${Field} label="Energie"><${Choice} value=${f.energy} onChange=${v => up('energy', v)} options=${[['leicht', 'Leicht'], ['fokus', 'Fokus']]} /><//>
    <${Field} label="Quest"><select value=${f.quest_id || ''} onChange=${e => up('quest_id', e.target.value || null)}>
      <option value="">– keine –</option>${quests.map(q => html`<option value=${q.id}>${q.title}</option>`)}</select><//>
    <${Field} label="Notiz"><textarea rows="3" value=${f.notes || ''} onInput=${e => up('notes', e.target.value)}></textarea><//>
    ${t?.link && html`<p><a href=${t.link} target="_blank" rel="noopener">↗ In ${t.source} öffnen</a></p>`}
    <div class="sheet-actions">
      ${t && f.status !== 'irgendwann' && html`<button class="btn ghost" onClick=${async () => { await saveTask(id, { status: 'irgendwann' }); closeSheet(); }}>💤 Irgendwann</button>`}
      ${t && f.status === 'irgendwann' && html`<button class="btn ghost" onClick=${async () => { await saveTask(id, { status: 'offen', kind: 'aufgabe' }); closeSheet(); }}>Aktivieren</button>`}
      ${t && html`<button class="btn ghost danger" onClick=${async () => { await letGo(t); closeSheet(); }}>Loslassen</button>`}
      <button class="btn" onClick=${save}>Speichern</button>
    </div>
  </div>`;
}

// ---------- Ziel / Meilenstein ----------
function GoalSheet({ id, preset, parsed }) {
  const g = id ? state.data.goals.find(x => x.id === id) : null;
  const [f, setF] = useState(() => ({ title: '', outcome: '', area_id: null, target_date: '', year: new Date().getFullYear(), parent_id: null, ...preset, ...(g || {}) }));
  const up = (k, v) => setF(x => ({ ...x, [k]: v }));
  const isMs = !!f.parent_id;
  const save = async () => {
    if (!f.title.trim()) return toast('Titel fehlt.');
    await saveGoal(id, { title: f.title.trim(), outcome: f.outcome || null, area_id: f.area_id || null, target_date: f.target_date || null,
      year: Number(f.year), parent_id: f.parent_id || null });
    if (parsed) await confirmParsed(parsed);
    closeSheet();
  };
  return html`<div>
    <h2>${isMs ? 'Meilenstein' : 'Jahresziel'}</h2>
    <${Field} label="Titel"><input value=${f.title} onInput=${e => up('title', e.target.value)} placeholder=${isMs ? 'z. B. 10 km am Stück' : 'z. B. Halbmarathon unter 2 Stunden'} /><//>
    ${!isMs && html`<${Field} label="Woran merke ich, dass ich es geschafft habe?"><input value=${f.outcome || ''} onInput=${e => up('outcome', e.target.value)} /><//>`}
    <${Field} label="Bereich"><${AreaSelect} value=${f.area_id} onChange=${v => up('area_id', v)} /><//>
    <div class="field-row">
      <${Field} label="Zieldatum"><input type="date" value=${f.target_date || ''} onInput=${e => up('target_date', e.target.value)} /><//>
      ${!isMs && html`<${Field} label="Jahr"><input type="number" value=${f.year} onInput=${e => up('year', e.target.value)} /><//>`}
    </div>
    <div class="sheet-actions">
      ${g && html`<button class="btn ghost danger" onClick=${async () => { if (confirm('Ziel archivieren?')) { await saveGoal(id, { status: 'archiviert' }); closeSheet(); } }}>Archivieren</button>`}
      <button class="btn" onClick=${save}>Speichern</button>
    </div>
  </div>`;
}

// ---------- Quest ----------
function QuestSheet({ id, preset }) {
  const q = id ? state.data.quests.find(x => x.id === id) : null;
  const [f, setF] = useState(() => ({ title: '', notes: '', area_id: null, goal_id: null, status: 'aktiv', ...preset, ...(q || {}) }));
  const up = (k, v) => setF(x => ({ ...x, [k]: v }));
  const goals = state.data.goals.filter(g => g.status === 'aktiv');
  const save = async () => {
    if (!f.title.trim()) return toast('Titel fehlt.');
    await saveQuest(id, { title: f.title.trim(), notes: f.notes || null, area_id: f.area_id || null, goal_id: f.goal_id || null, status: f.status });
    closeSheet();
  };
  return html`<div>
    <h2>Quest</h2>
    <${Field} label="Titel"><input value=${f.title} onInput=${e => up('title', e.target.value)} placeholder="z. B. Laufplan 8 Wochen" /><//>
    <${Field} label="Bereich"><${AreaSelect} value=${f.area_id} onChange=${v => up('area_id', v)} /><//>
    <${Field} label="Gehört zu Ziel / Meilenstein"><select value=${f.goal_id || ''} onChange=${e => up('goal_id', e.target.value || null)}>
      <option value="">– keinem –</option>${goals.map(g => html`<option value=${g.id}>${g.parent_id ? '  ↳ ' : ''}${g.title}</option>`)}</select><//>
    <${Field} label="Status"><${Choice} value=${f.status} onChange=${v => up('status', v)} options=${[['aktiv', 'Aktiv'], ['geparkt', 'Geparkt'], ['erledigt', 'Erledigt']]} /><//>
    <${Field} label="Notiz"><textarea rows="3" value=${f.notes || ''} onInput=${e => up('notes', e.target.value)}></textarea><//>
    <div class="sheet-actions"><button class="btn" onClick=${save}>Speichern</button></div>
  </div>`;
}

// ---------- Routine ----------
function RoutineSheet({ id }) {
  const r = id ? state.data.routines.find(x => x.id === id) : null;
  const [f, setF] = useState(() => ({ title: '', area_id: null, start_time: '', duration_min: 30, weekdays: [1, 2, 3, 4, 5, 6, 7], notes: '', active: true,
    ...(r || {}), start_time: r?.start_time ? r.start_time.slice(0, 5) : '' }));
  const up = (k, v) => setF(x => ({ ...x, [k]: v }));
  const toggleDay = n => up('weekdays', f.weekdays.includes(n) ? f.weekdays.filter(x => x !== n) : [...f.weekdays, n].sort());
  const save = async () => {
    if (!f.title.trim()) return toast('Titel fehlt.');
    if (!f.weekdays.length) return toast('Mindestens einen Wochentag wählen.');
    await saveRoutine(id, { title: f.title.trim(), area_id: f.area_id || null, start_time: f.start_time || null,
      duration_min: Number(f.duration_min) || 30, weekdays: f.weekdays, notes: f.notes || null, active: f.active });
    closeSheet();
  };
  return html`<div>
    <h2>🔁 Routine</h2>
    <${Field} label="Titel"><input value=${f.title} onInput=${e => up('title', e.target.value)} placeholder="z. B. Morgenroutine, Sport, Inbox leeren" /><//>
    <${Field} label="Bereich"><${AreaSelect} value=${f.area_id} onChange=${v => up('area_id', v)} /><//>
    <div class="field-row">
      <${Field} label="Wunschzeit (leer = flexibel)"><input type="time" value=${f.start_time} onInput=${e => up('start_time', e.target.value)} /><//>
      <${Field} label="Dauer (Min.)"><input type="number" min="5" max="600" step="5" value=${f.duration_min} onInput=${e => up('duration_min', e.target.value)} /><//>
    </div>
    <${Field} label="Dauer"><${Choice} value=${Number(f.duration_min)} onChange=${v => up('duration_min', v)} options=${[[10, '10'], [15, '15'], [30, '30'], [45, '45'], [60, '60'], [90, '90 Min.']]} /><//>
    <${Field} label="Wochentage"><div class="choice">${WEEKDAYS.map(([n, l]) => html`<button type="button" class=${`chip ${f.weekdays.includes(n) ? 'on' : ''}`} onClick=${() => toggleDay(n)}>${l}</button>`)}</div><//>
    <div class="sheet-actions">
      ${r && html`<button class="btn ghost danger" onClick=${async () => { if (confirm('Routine löschen?')) { await deleteRoutine(r); closeSheet(); } }}>Löschen</button>`}
      <button class="btn" onClick=${save}>Speichern</button>
    </div>
  </div>`;
}

// ---------- Neuer Schlüssel ----------
function NewTokenSheet({ kind }) {
  const [name, setName] = useState(kind === 'agent' ? 'Claude-Routine' : 'iPhone');
  const [token, setToken] = useState(null);
  const copy = async (s) => { try { await navigator.clipboard.writeText(s); toast('Kopiert.'); } catch { toast('Bitte manuell kopieren.'); } };
  if (token) return html`<div>
    <h2>Dein Schlüssel</h2>
    <p class="warn">Er wird nur dieses eine Mal angezeigt. Jetzt kopieren und sicher ablegen.</p>
    <div class="token-box" onClick=${() => copy(token)}>${token}</div>
    <button class="btn" onClick=${() => copy(token)}>Kopieren</button>
    ${kind === 'geraet'
      ? html`<p class="muted small">Im Kurzbefehl „Reinlabern“ einsetzen. Die Supabase-Adresse dazu: <b>${SUPABASE_URL || JSON.parse(localStorage.getItem('lrpg-config') || '{}').url}</b></p>`
      : html`<p class="muted small">Gib ihn der Claude-Routine (siehe Anleitung SETUP.md, Schritt „Claude-Routine“).</p>`}
    <div class="sheet-actions"><button class="btn ghost" onClick=${closeSheet}>Fertig</button></div>
  </div>`;
  return html`<div>
    <h2>${kind === 'agent' ? '🤖 Claude-Schlüssel' : '📱 Geräte-Schlüssel'}</h2>
    <p class="muted small">${kind === 'agent' ? 'Erlaubt der Claude-Routine, die Inbox zu lesen, einzusortieren und die Tageskarte zu schreiben.' : 'Erlaubt nur zwei Dinge: Text in die Inbox schreiben und die Tageskarte lesen.'}</p>
    <${Field} label="Name"><input value=${name} onInput=${e => setName(e.target.value)} /><//>
    <div class="sheet-actions"><button class="btn" onClick=${async () => setToken(await createToken(kind, name || kind))}>Erzeugen</button></div>
  </div>`;
}

const SHEETS = { capture: CaptureSheet, task: TaskSheet, goal: GoalSheet, quest: QuestSheet, newToken: NewTokenSheet, routine: RoutineSheet };

export function Sheet() {
  const s = state.sheet;
  if (!s) return null;
  const C = SHEETS[s.type];
  return html`<div class="sheet-backdrop" onClick=${closeSheet}>
    <div class="sheet" onClick=${e => e.stopPropagation()}>
      <div class="sheet-grip"></div>
      <${C} ...${s} key=${s.type + (s.id || '')} />
    </div>
  </div>`;
}
