import { html } from 'htm/preact';
import { areaById, completeTask, reopenTask, openSheet } from '../store.js';
import { relDate, daysBetween, today } from '../logic.js';

export { html };

export function AreaTag({ id, short }) {
  const a = areaById(id);
  if (!a) return null;
  return html`<span class="area-tag" style=${`--c:${a.color}`}>${a.icon} ${short ? a.name.split(' ')[0] : a.name}</span>`;
}

export function Due({ date }) {
  if (!date) return null;
  const n = daysBetween(today(), date);
  const cls = n < 0 ? 'due late' : n <= 1 ? 'due soon' : 'due';
  return html`<span class=${cls}>${n < 0 ? 'überfällig ' : ''}${relDate(date)}</span>`;
}

export function Check({ done, onClick, big }) {
  return html`<button class=${`check ${done ? 'done' : ''} ${big ? 'big' : ''}`} aria-label=${done ? 'Wieder öffnen' : 'Erledigt'}
    onClick=${e => { e.stopPropagation(); onClick(); }}>
    <svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
  </button>`;
}

export function TaskRow({ t, showArea = true }) {
  const done = t.status === 'erledigt';
  return html`<div class=${`task-row ${done ? 'is-done' : ''}`} onClick=${() => openSheet('task', { id: t.id })}>
    <${Check} done=${done} onClick=${() => (done ? reopenTask(t) : completeTask(t))} />
    <div class="task-main">
      <div class="task-title">${t.title}</div>
      <div class="task-meta">
        ${showArea && html`<${AreaTag} id=${t.area_id} short />`}
        <${Due} date=${t.due_date} />
        ${t.link && html`<span class="meta-link">↗ ${t.source}</span>`}
      </div>
    </div>
  </div>`;
}

export function Section({ title, right, children }) {
  return html`<section class="section">
    <div class="section-head"><h2>${title}</h2>${right}</div>
    ${children}
  </section>`;
}

export function Empty({ icon = '✨', children }) {
  return html`<div class="empty"><div class="empty-icon">${icon}</div><div>${children}</div></div>`;
}

export function Segmented({ value, options, onChange }) {
  return html`<div class="segmented">
    ${options.map(([v, label]) => html`<button class=${v === value ? 'on' : ''} onClick=${() => onChange(v)}>${label}</button>`)}
  </div>`;
}

export function Bar({ pct, color }) {
  return html`<div class="bar"><div style=${`width:${Math.max(0, Math.min(100, pct * 100))}%;${color ? `background:${color}` : ''}`}></div></div>`;
}
