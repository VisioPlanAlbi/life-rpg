import { useState, useEffect } from 'preact/hooks';
import { html, AreaTag, Section, Empty } from './common.js';
import { state, confirmParsed, deleteInbox, openSheet, acceptSuggestion, rejectSuggestion, answerQuestion } from '../store.js';
import { useSpeech, speechSupported, startListening, stopListening } from '../speech.js';
import { relDate, timeOf } from '../logic.js';
import { ROUTINE_TIMES } from '../config.js';

const KIND = {
  aufgabe: ['✅', 'Aufgabe'], termin: ['📅', 'Termin'], idee: ['💡', 'Idee'], notiz: ['📝', 'Notiz'],
  ziel: ['🎯', 'Ziel'], quest: ['🗺️', 'Quest'], befehl: ['⚙️', 'Befehl'], frage: ['❓', 'Rückfrage'],
};

function when(iso) {
  const d = new Date(iso);
  return `${relDate(d.toLocaleDateString('sv-SE'))}, ${timeOf(iso)}`;
}

function targetOf(p) {
  const { data } = state;
  if (p.target_table === 'tasks') return data.tasks.find(t => t.id === p.target_id);
  if (p.target_table === 'events') return data.events.find(t => t.id === p.target_id);
  if (p.target_table === 'goals') return data.goals.find(t => t.id === p.target_id);
  if (p.target_table === 'quests') return data.quests.find(t => t.id === p.target_id);
  return null;
}

function Understood({ p }) {
  const src = state.data.inbox.find(i => i.id === p.inbox_id);
  const target = targetOf(p);
  const [icon, label] = KIND[p.kind] || ['•', p.kind];
  const d = p.payload || {};
  const area = target?.area_id || (d.area && state.data.areas.find(a => a.name === d.area)?.id);
  const date = d.due_date || d.starts_at || d.target_date;
  const [answering, setAnswering] = useState(!!p.question);
  const [reply, setReply] = useState('');
  const sp = useSpeech();
  const [listeningHere, setListeningHere] = useState(false);
  useEffect(() => { if (listeningHere && (sp.listening || sp.text)) setReply(sp.text); if (listeningHere && !sp.listening) setListeningHere(false); }, [sp.text, sp.listening]);
  const edit = () => {
    if (p.target_table === 'tasks' && target) openSheet('task', { id: target.id, parsed: p });
    else if (p.target_table === 'goals' && target) openSheet('goal', { id: target.id, parsed: p });
    else setAnswering(true); // Termine & Co.: Korrektur in eigenen Worten an Claude
  };
  const send = async (t) => { stopListening(); if (await answerQuestion(p, t)) { setReply(''); setAnswering(false); } };
  const inCalendar = d.kalender === true || target?.source === 'gcal';
  const options = Array.isArray(d.optionen) ? d.optionen : [];
  return html`<div class=${`understood ${p.question ? 'has-question' : ''}`}>
    ${src && html`<div class="said">„${src.text}“</div>`}
    <div class="understood-row">
      <span class="kind">${icon} ${label}</span>
      <span class="understood-title">${target?.title || d.title || d.action || '–'}</span>
    </div>
    <div class="task-meta">
      ${area && html`<${AreaTag} id=${area} short />`}
      ${date && html`<span class="due">${date.length > 10 ? `${relDate(date.slice(0, 10))}, ${date.slice(11, 16)}` : relDate(date)}</span>`}
      ${inCalendar && html`<span class="due ok">✓ im Kalender</span>`}
      ${p.confidence != null && p.confidence < 0.7 && html`<span class="due late">unsicher</span>`}
    </div>
    ${p.question && html`<div class="question">❓ ${p.question}</div>`}
    ${answering
      ? html`<div class="answer">
          ${options.length > 0 && html`<div class="choice">${options.map(o => html`<button class="chip" onClick=${() => send(o)}>${o}</button>`)}</div>`}
          <div class="answer-row">
            <input value=${reply} onInput=${e => setReply(e.target.value)} placeholder=${p.question ? 'Deine Antwort …' : 'Was soll ich ändern?'}
              onKeyDown=${e => e.key === 'Enter' && send(reply)} />
            ${speechSupported && html`<button class="btn small ghost" title="Sprechen"
              onClick=${() => { if (sp.listening) stopListening(); else { setListeningHere(true); startListening(reply); } }}>${listeningHere && sp.listening ? '■' : '🎙️'}</button>`}
            <button class="btn small" disabled=${!reply.trim()} onClick=${() => send(reply)}>Senden</button>
          </div>
          ${!p.question && html`<button class="link" onClick=${() => setAnswering(false)}>Abbrechen</button>`}
        </div>`
      : html`<div class="understood-actions">
          <button class="btn small ghost" onClick=${edit}>Korrigieren</button>
          <button class="btn small" onClick=${() => confirmParsed(p)}>Passt ✓</button>
        </div>`}
  </div>`;
}

export function Inbox() {
  const { data } = state;
  const cutoff = Date.now() - 48 * 3600e3;
  // Rückfragen bleiben, bis sie beantwortet sind; alles andere gilt nach 48 h als bestätigt
  const toConfirm = data.parsed.filter(p => !p.confirmed && (p.question || new Date(p.created_at) > cutoff))
    .sort((a, b) => (b.question ? 1 : 0) - (a.question ? 1 : 0));
  const raw = data.inbox.filter(i => i.status === 'neu').slice().reverse();
  const suggestions = data.tasks.filter(t => t.status === 'vorschlag');
  return html`<div class="page">
    <header class="page-head"><h1>Inbox</h1><p>Alles, was du einsprichst, landet hier. Claude sortiert um ${ROUTINE_TIMES.join(', ')} Uhr.</p></header>

    ${suggestions.length > 0 && html`<${Section} title=${`Vorschläge · ${suggestions.length}`}>
      ${suggestions.map(t => html`<div class="understood" key=${t.id}>
        ${t.notes && html`<div class="said">${t.notes}</div>`}
        <div class="understood-row"><span class="kind">💡 ${t.source === 'gmail' ? 'Aus Meeting' : 'Vorschlag'}</span>
          <span class="understood-title">${t.title}</span></div>
        <div class="task-meta"><${AreaTag} id=${t.area_id} short />${t.due_date && html`<span class="due">${relDate(t.due_date)}</span>`}
          ${t.link && html`<a class="meta-link" href=${t.link} target="_blank" rel="noopener">↗ Quelle</a>`}</div>
        <div class="understood-actions">
          <button class="btn small ghost" onClick=${() => rejectSuggestion(t)}>Verwerfen</button>
          <button class="btn small ghost" onClick=${() => openSheet('task', { id: t.id })}>Anpassen</button>
          <button class="btn small" onClick=${() => acceptSuggestion(t)}>Annehmen ✓</button>
        </div>
      </div>`)}
    <//>`}

    <${Section} title=${`So habe ich es verstanden${toConfirm.length ? ` · ${toConfirm.length}` : ''}`}>
      ${toConfirm.length
        ? toConfirm.map(p => html`<${Understood} p=${p} key=${p.id} />`)
        : html`<${Empty} icon="👍">Nichts zu bestätigen. Unbestätigte Einträge gelten nach 48 Stunden als richtig.<//>`}
    <//>

    <${Section} title=${`Wartet auf Claude${raw.length ? ` · ${raw.length}` : ''}`}>
      ${raw.length
        ? raw.map(i => html`<div class="raw-row" key=${i.id}>
            <div class="raw-text">${i.text}</div>
            <div class="raw-meta"><span>${i.source === 'kurzbefehl' ? '🎙️' : i.source === 'slack' ? '💬' : '✏️'} ${when(i.created_at)}</span>
              <button class="link danger" onClick=${() => deleteInbox(i)}>Löschen</button></div>
          </div>`)
        : html`<${Empty} icon="📭">Inbox leer. Sprich etwas ein – unten rechts.<//>`}
    <//>
  </div>`;
}
