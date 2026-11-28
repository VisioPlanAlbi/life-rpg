import { html, AreaTag, Due, Check, TaskRow, Section, Empty } from './common.js';
import { state, currentCard, taskById, areaById, completeTask, reopenTask, setEnergy, reroll, openSheet, xpToday, setTab, promoteToMain } from '../store.js';
import { today, daysBetween, timeOf, greeting, longDate, XP } from '../logic.js';
import { ROUTINE_TIMES } from '../config.js';

function QuestCard({ t, main, reason, index, canReroll }) {
  if (!t) return null;
  const done = t.status === 'erledigt';
  const a = areaById(t.area_id);
  return html`<div class=${`quest-card ${main ? 'main' : 'side'} ${done ? 'is-done' : ''}`} style=${`--c:${a?.color || 'var(--accent)'}`}
      onClick=${() => openSheet('task', { id: t.id })}>
    <div class="quest-kicker">
      <span>${main ? '⚔️ Hauptquest' : '🗡️ Nebenquest'}</span>
      <span class="quest-xp">+${main ? XP.main : XP.side} XP</span>
    </div>
    <div class="quest-body">
      <${Check} big=${main} done=${done} onClick=${() => (done ? reopenTask(t) : completeTask(t))} />
      <div class="quest-text">
        <div class="quest-title">${t.title}</div>
        <div class="task-meta"><${AreaTag} id=${t.area_id} short /><${Due} date=${t.due_date} /></div>
        ${reason && html`<div class="quest-reason">${reason}</div>`}
      </div>
    </div>
    ${!main && !done && html`<div class="quest-actions">
      <button class="link" onClick=${e => { e.stopPropagation(); promoteToMain(t.id); }}>Zur Hauptquest</button>
      ${canReroll && html`<button class="link" onClick=${e => { e.stopPropagation(); reroll(index); }}>🎲 Neu würfeln</button>`}
    </div>`}
  </div>`;
}

function EnergyCheck({ card }) {
  const levels = [['niedrig', '🪫 Niedrig'], ['mittel', '🔋 Mittel'], ['hoch', '⚡ Hoch']];
  const times = [[60, '1 Std.'], [120, '2 Std.'], [240, '4 Std.'], [480, 'Ganzer Tag']];
  return html`<div class="energy">
    <div class="energy-row">
      <span class="energy-label">Energie</span>
      ${levels.map(([v, l]) => html`<button class=${`chip ${card.energy === v ? 'on' : ''}`} onClick=${() => setEnergy(v, card.free_minutes || 120)}>${l}</button>`)}
    </div>
    <div class="energy-row">
      <span class="energy-label">Frei</span>
      ${times.map(([v, l]) => html`<button class=${`chip ${card.free_minutes === v ? 'on' : ''}`} onClick=${() => setEnergy(card.energy || 'mittel', v)}>${l}</button>`)}
    </div>
  </div>`;
}

export function Today() {
  const { data } = state;
  const card = currentCard();
  const main = taskById(card.main_task_id);
  const sides = card.side_task_ids.map(taskById).filter(Boolean);
  const T = today();
  const inCard = new Set([card.main_task_id, ...card.side_task_ids]);
  const dueToo = data.tasks.filter(t => t.status === 'offen' && t.due_date && daysBetween(T, t.due_date) <= 0 && !inCard.has(t.id));
  const doneToday = data.tasks.filter(t => t.status === 'erledigt' && t.completed_at && new Date(t.completed_at).toLocaleDateString('sv-SE') === T && !inCard.has(t.id));
  const events = data.events.filter(e => new Date(e.starts_at).toLocaleDateString('sv-SE') === T);
  const waiting = data.inbox.filter(i => i.status === 'neu').length;
  const allDone = main && main.status === 'erledigt' && sides.every(s => s.status === 'erledigt');
  const canReroll = (card.rerolls || 0) < 2;

  return html`<div class="page">
    <header class="hero">
      <div class="hero-date">${longDate(T)}</div>
      <h1>${greeting()}${state.user?.email ? '' : ''}.</h1>
      <p class="hero-summary">${card.summary || (card.auto
        ? (main ? 'Claude hat heute noch nicht geplant – diese Karte ist automatisch berechnet.' : 'Noch nichts geplant.')
        : '')}</p>
      <div class="hero-stats">
        <span class="pill xp">⭐ ${xpToday()} XP heute</span>
        ${waiting > 0 && html`<button class="pill" onClick=${() => setTab('inbox')}>📥 ${waiting} warten auf Claude</button>`}
      </div>
    </header>

    <${EnergyCheck} card=${card} />

    ${allDone && html`<div class="victory">🏆 Tageskarte geschafft! Alles weitere ist Bonus.</div>`}

    ${main
      ? html`<div class="quests">
          <${QuestCard} t=${main} main reason=${card.reasons?.[main.id]} />
          ${sides.map((t, i) => html`<${QuestCard} t=${t} index=${i} reason=${card.reasons?.[t.id]} canReroll=${canReroll} />`)}
        </div>`
      : html`<${Empty} icon="🌱">Keine offenen Aufgaben. Sprich etwas ein – unten rechts.<//>`}

    ${events.length > 0 && html`<${Section} title="Termine heute">
      ${events.map(e => html`<div class="event-row">
        <span class="event-time">${e.all_day ? 'ganztags' : timeOf(e.starts_at)}</span>
        <span class="event-title">${e.title}</span>
        <${AreaTag} id=${e.area_id} short />
      </div>`)}
    <//>`}

    ${dueToo.length > 0 && html`<${Section} title="Ebenfalls fällig">
      ${dueToo.map(t => html`<${TaskRow} t=${t} />`)}
    <//>`}

    ${doneToday.length > 0 && html`<${Section} title="Außerdem erledigt">
      ${doneToday.map(t => html`<${TaskRow} t=${t} />`)}
    <//>`}

    <p class="footnote">Claude plant um ${ROUTINE_TIMES.join(', ')} Uhr.</p>
  </div>`;
}
