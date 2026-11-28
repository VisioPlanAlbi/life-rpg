import { useState } from 'preact/hooks';
import { html, AreaTag, Section, Empty, Segmented, Bar, Check, TaskRow } from './common.js';
import { state, openSheet, goalReached } from '../store.js';

function progress(goal) {
  const { goals, quests, tasks } = state.data;
  const ms = goals.filter(g => g.parent_id === goal.id);
  if (ms.length) return ms.filter(m => m.status === 'erreicht').length / ms.length;
  const qs = quests.filter(q => q.goal_id === goal.id);
  const ts = tasks.filter(t => t.goal_id === goal.id || qs.some(q => q.id === t.quest_id));
  if (!ts.length) return goal.status === 'erreicht' ? 1 : 0;
  return ts.filter(t => t.status === 'erledigt').length / ts.length;
}

function QuestBlock({ q }) {
  const [open, setOpen] = useState(false);
  const ts = state.data.tasks.filter(t => t.quest_id === q.id);
  const done = ts.filter(t => t.status === 'erledigt').length;
  return html`<div class="quest-block">
    <div class="quest-line" onClick=${() => setOpen(!open)}>
      <span>🗺️</span><span class="grow">${q.title}</span>
      <span class="muted">${done}/${ts.length}</span>
      <button class="link" onClick=${e => { e.stopPropagation(); openSheet('quest', { id: q.id }); }}>…</button>
    </div>
    ${open && html`<div class="quest-tasks">
      ${ts.filter(t => t.status !== 'erledigt').map(t => html`<${TaskRow} t=${t} showArea=${false} />`)}
      <button class="link" onClick=${() => openSheet('task', { id: null, preset: { quest_id: q.id, area_id: q.area_id, goal_id: q.goal_id } })}>+ Aufgabe</button>
    </div>`}
  </div>`;
}

function GoalCard({ g }) {
  const [open, setOpen] = useState(false);
  const { goals, quests, areas } = state.data;
  const area = areas.find(a => a.id === g.area_id);
  const ms = goals.filter(m => m.parent_id === g.id).sort((a, b) => a.sort - b.sort);
  const qs = quests.filter(q => q.goal_id === g.id && q.status !== 'erledigt');
  const p = progress(g);
  return html`<div class=${`goal-card ${g.status === 'erreicht' ? 'is-done' : ''}`} style=${`--c:${area?.color || 'var(--accent)'}`}>
    <div class="goal-head" onClick=${() => setOpen(!open)}>
      <div class="goal-icon">${area?.icon || '🎯'}</div>
      <div class="grow">
        <div class="goal-title">${g.title}</div>
        ${g.outcome && html`<div class="muted small">${g.outcome}</div>`}
        <${Bar} pct=${p} color=${area?.color} />
      </div>
      <div class="goal-pct">${Math.round(p * 100)}%</div>
    </div>
    ${open && html`<div class="goal-body">
      <div class="sub-head">Meilensteine</div>
      ${ms.map(m => html`<div class="milestone" key=${m.id}>
        <${Check} done=${m.status === 'erreicht'} onClick=${() => goalReached(m)} />
        <span class="grow" onClick=${() => openSheet('goal', { id: m.id })}>${m.title}</span>
        ${m.target_date && html`<span class="muted small">${m.target_date.slice(5).split('-').reverse().join('.')}.</span>`}
      </div>`)}
      <button class="link" onClick=${() => openSheet('goal', { id: null, preset: { parent_id: g.id, area_id: g.area_id, year: g.year } })}>+ Meilenstein</button>
      <div class="sub-head">Quests</div>
      ${qs.map(q => html`<${QuestBlock} q=${q} key=${q.id} />`)}
      <button class="link" onClick=${() => openSheet('quest', { id: null, preset: { goal_id: g.id, area_id: g.area_id } })}>+ Quest</button>
      <div class="goal-foot">
        <button class="btn small ghost" onClick=${() => openSheet('goal', { id: g.id })}>Bearbeiten</button>
        <button class="btn small" onClick=${() => goalReached(g)}>${g.status === 'erreicht' ? 'Wieder öffnen' : '🏆 Erreicht'}</button>
      </div>
    </div>`}
  </div>`;
}

export function Goals() {
  const now = new Date().getFullYear();
  const [year, setYear] = useState(now);
  const { goals, quests } = state.data;
  const yearGoals = goals.filter(g => !g.parent_id && g.year === year);
  const looseQuests = quests.filter(q => !q.goal_id && q.status === 'aktiv');
  return html`<div class="page">
    <header class="page-head row">
      <h1>Ziele</h1>
      <button class="btn small" onClick=${() => openSheet('goal', { id: null, preset: { year } })}>+ Jahresziel</button>
    </header>
    <${Segmented} value=${year} onChange=${setYear} options=${[[now, String(now)], [now + 1, String(now + 1)]]} />
    ${yearGoals.length
      ? html`<div class="goals">${yearGoals.map(g => html`<${GoalCard} g=${g} key=${g.id} />`)}</div>`
      : html`<${Empty} icon="🎯">Noch keine Jahresziele für ${year}. Leg eins an oder sprich es ein: „Mein Ziel für ${year}: …“<//>`}
    <${Section} title="Quests ohne Ziel" right=${html`<button class="link" onClick=${() => openSheet('quest', { id: null })}>+ Quest</button>`}>
      ${looseQuests.length ? looseQuests.map(q => html`<${QuestBlock} q=${q} key=${q.id} />`) : html`<p class="muted small">Keine.</p>`}
    <//>
  </div>`;
}
