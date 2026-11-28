import { html, AreaTag, Due, Check, TaskRow, Section, Empty } from './common.js';
import { state, currentCard, taskById, areaById, completeTask, reopenTask, setEnergy, reroll, openSheet, xpToday, setTab, promoteToMain,
  autoPlan, clearPlan, toggleBlock } from '../store.js';
import { today, daysBetween, timeOf, greeting, longDate, XP } from '../logic.js';
import { ROUTINE_TIMES, PLAN_SHORTCUT, CALENDAR_SHORTCUT } from '../config.js';
import { isIOS } from '../speech.js';

const runShortcut = name => `shortcuts://run-shortcut?name=${encodeURIComponent(name)}`;
const ART_ICON = { routine: '🔁', aufgabe: '⚔️', pause: '☕', fokus: '🎯', sonstiges: '•', termin: '📅' };

// Tagesplan: Blöcke und feste Termine auf einem Zeitstrahl
function DayPlan({ events, card }) {
  const blocks = state.data.plan;
  const now = Date.now();
  if (!blocks.length) return html`<div class="plan-empty">
    <div class="plan-empty-title">🗓️ Noch kein Tagesplan</div>
    <div class="muted small">Routinen, Quests und Fälliges bekommen feste Zeiten – um deine Termine herum.</div>
    <div class="btn-row">
      ${isIOS && html`<a class="btn small" href=${runShortcut(PLAN_SHORTCUT)}>🎙️ Mit Sekretärin planen</a>`}
      <button class=${`btn small ${isIOS ? 'ghost' : ''}`} onClick=${autoPlan}>⚡ Automatisch planen</button>
    </div>
    ${!state.data.routines.length && html`<button class="link" onClick=${() => setTab('ich')}>Routinen anlegen (unter „Ich“) →</button>`}
  </div>`;

  const rows = [
    ...blocks.map(b => ({ k: b.id, b, s: b.starts_at, e: b.ends_at })),
    ...events.filter(e => !e.all_day).map(e => ({ k: e.id, ev: e, s: e.starts_at, e: e.ends_at || new Date(new Date(e.starts_at).getTime() + 36e5).toISOString() })),
  ].sort((a, b) => (a.s < b.s ? -1 : 1));
  const allDay = events.filter(e => e.all_day);
  const doneN = blocks.filter(b => b.done || (b.task_id && taskById(b.task_id)?.status === 'erledigt')).length;

  return html`<div class="plan">
    ${allDay.map(e => html`<div class="plan-row event"><span class="plan-time">ganztags</span><span class="plan-icon">📅</span><span class="plan-title">${e.title}</span></div>`)}
    ${rows.map(({ k, b: raw, ev, s, e }) => {
      // Aufgabe woanders abgehakt (z. B. auf der Quest-Karte) = Block erledigt
      const b = raw && { ...raw, done: raw.done || (!!raw.task_id && taskById(raw.task_id)?.status === 'erledigt') };
      const past = new Date(e).getTime() < now, cur = new Date(s).getTime() <= now && !past;
      const a = areaById(b?.area_id || ev?.area_id);
      const main = b?.task_id && b.task_id === card.main_task_id;
      return html`<div key=${k} class=${`plan-row ${ev ? 'event' : ''} ${past ? 'past' : ''} ${cur ? 'now' : ''} ${b?.done ? 'is-done' : ''}`}
          style=${a ? `--c:${a.color}` : ''} onClick=${() => b?.task_id && openSheet('task', { id: b.task_id })}>
        <span class="plan-time">${timeOf(s)}<small>${timeOf(e)}</small></span>
        <span class="plan-icon">${ev ? '📅' : main ? '⚔️' : b.task_id && card.side_task_ids.includes(b.task_id) ? '🗡️' : ART_ICON[b.art] || '•'}</span>
        <span class="plan-title">${ev ? ev.title : b.title}${cur ? html` <em class="plan-now">jetzt</em>` : ''}</span>
        ${b && html`<${Check} done=${b.done} onClick=${() => toggleBlock(b)} />`}
      </div>`;
    })}
    <div class="plan-foot">
      <span class="muted small">${doneN}/${blocks.length} erledigt</span>
      <span class="grow"></span>
      ${isIOS && html`<a class="link" href=${runShortcut(CALENDAR_SHORTCUT)}>📅 In Kalender</a>`}
      ${isIOS && html`<a class="link" href=${runShortcut(PLAN_SHORTCUT)}>🎙️ Umplanen</a>`}
      <button class="link" onClick=${() => confirm('Offene Blöcke verwerfen und neu berechnen?') && autoPlan()}>⚡ Neu</button>
      <button class="link danger" onClick=${() => confirm('Tagesplan löschen? Abgehakte Blöcke bleiben.') && clearPlan()}>Löschen</button>
    </div>
  </div>`;
}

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

    <${Section} title="Tagesplan"><${DayPlan} events=${events} card=${card} /><//>

    ${events.length > 0 && !state.data.plan.length && html`<${Section} title="Termine heute">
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
