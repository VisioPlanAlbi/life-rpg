import { useState } from 'preact/hooks';
import { html, TaskRow, Section, Empty, Segmented } from './common.js';
import { state, openSheet } from '../store.js';
import { today, daysBetween } from '../logic.js';

function groupOpen(tasks) {
  const T = today();
  const g = { 'Überfällig': [], 'Heute': [], 'Diese Woche': [], 'Später': [], 'Ohne Datum': [] };
  for (const t of tasks) {
    if (!t.due_date) { g['Ohne Datum'].push(t); continue; }
    const n = daysBetween(T, t.due_date);
    if (n < 0) g['Überfällig'].push(t);
    else if (n === 0) g['Heute'].push(t);
    else if (n <= 7) g['Diese Woche'].push(t);
    else g['Später'].push(t);
  }
  for (const k in g) g[k].sort((a, b) => (a.due_date || '9').localeCompare(b.due_date || '9') || b.importance - a.importance);
  return g;
}

export function Tasks() {
  const [view, setView] = useState('offen');
  const [area, setArea] = useState(null);
  const { data } = state;
  const filtered = data.tasks.filter(t => !area || t.area_id === area);
  const open = filtered.filter(t => t.status === 'offen');
  const someday = filtered.filter(t => t.status === 'irgendwann');
  const done = filtered.filter(t => t.status === 'erledigt').sort((a, b) => (b.completed_at || '').localeCompare(a.completed_at || '')).slice(0, 60);

  return html`<div class="page">
    <header class="page-head row">
      <h1>Aufgaben</h1>
      <button class="btn small" onClick=${() => openSheet('task', { id: null })}>+ Neu</button>
    </header>
    <${Segmented} value=${view} onChange=${setView}
      options=${[['offen', `Offen ${open.length}`], ['irgendwann', `Irgendwann ${someday.length}`], ['erledigt', 'Erledigt']]} />
    <div class="area-filter">
      <button class=${`chip ${!area ? 'on' : ''}`} onClick=${() => setArea(null)}>Alle</button>
      ${data.areas.map(a => html`<button class=${`chip ${area === a.id ? 'on' : ''}`} onClick=${() => setArea(area === a.id ? null : a.id)}>${a.icon}</button>`)}
    </div>

    ${view === 'offen' && (open.length
      ? Object.entries(groupOpen(open)).filter(([, l]) => l.length).map(([k, l]) => html`<${Section} title=${`${k} · ${l.length}`}>
          ${l.map(t => html`<${TaskRow} t=${t} key=${t.id} showArea=${!area} />`)}<//>`)
      : html`<${Empty} icon="🎉">Keine offenen Aufgaben.<//>`)}

    ${view === 'irgendwann' && (someday.length
      ? html`<${Section} title="Geparkte Ideen und Aufgaben">
          ${someday.map(t => html`<div class="task-row" key=${t.id} onClick=${() => openSheet('task', { id: t.id })}>
            <span class="someday-icon">${t.kind === 'idee' ? '💡' : t.kind === 'notiz' ? '📝' : '💤'}</span>
            <div class="task-main"><div class="task-title">${t.title}</div></div>
          </div>`)}<//>`
      : html`<${Empty} icon="🗃️">Das Archiv „Irgendwann“ ist leer.<//>`)}

    ${view === 'erledigt' && (done.length
      ? html`<${Section} title="Zuletzt erledigt">${done.map(t => html`<${TaskRow} t=${t} key=${t.id} />`)}<//>`
      : html`<${Empty} icon="🌱">Noch nichts erledigt.<//>`)}
  </div>`;
}
