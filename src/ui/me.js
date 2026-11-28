import { html, Section, Bar } from './common.js';
import { state, totalXp, xpByArea, openSheet, revokeToken, exportAll, signOut, leaveDemo, saveArea, saveRoutine, saveSettings, daySettings, areaById } from '../store.js';
import { levelInfo, WEEKDAYS } from '../logic.js';
import { APP_VERSION } from '../version.js';

export function Me() {
  const { data, backend, user } = state;
  const total = totalXp();
  const lv = levelInfo(total);
  const all = xpByArea(0), m30 = xpByArea(30);
  const max30 = Math.max(1, ...data.areas.map(a => m30[a.id] || 0));
  const tokens = data.tokens.filter(t => !t.revoked);

  return html`<div class="page">
    <header class="level-hero">
      <div class="level-ring"><span>${lv.level}</span></div>
      <div class="grow">
        <div class="muted small">Gesamtlevel</div>
        <div class="level-xp">${total} XP</div>
        <${Bar} pct=${lv.pct} />
        <div class="muted small">${lv.need - lv.into} XP bis Level ${lv.level + 1}</div>
      </div>
    </header>

    <${Section} title="Lebensbereiche · letzte 30 Tage">
      ${data.areas.map(a => {
        const l = levelInfo(all[a.id] || 0);
        return html`<div class="area-stat" key=${a.id} onClick=${() => {
            const name = prompt('Name des Lebensbereichs', a.name);
            if (name && name.trim() && name !== a.name) saveArea(a.id, { name: name.trim() });
          }}>
          <span class="area-icon">${a.icon}</span>
          <div class="grow">
            <div class="area-line"><span>${a.name}</span><span class="muted small">Lv ${l.level} · ${m30[a.id] || 0} XP</span></div>
            <${Bar} pct=${(m30[a.id] || 0) / max30} color=${a.color} />
          </div>
        </div>`;
      })}
      <p class="muted small">Tippen zum Umbenennen. Das Rad des Lebens mit Selbsteinschätzung kommt in Phase 3.</p>
    <//>

    <${Section} title="Routinen & Tagesplan" right=${html`<button class="link" onClick=${() => openSheet('routine')}>＋ Routine</button>`}>
      ${data.routines.length === 0 && html`<p class="muted small">Noch keine Routinen. Lege wiederkehrende Blöcke an, z. B. Morgenroutine 7:00 (30 Min.), Sport, Inbox leeren.</p>`}
      ${[...data.routines].sort((a, b) => (a.start_time || '99') < (b.start_time || '99') ? -1 : 1).map(r => html`<div key=${r.id} class=${`routine-row ${r.active ? '' : 'off'}`} onClick=${() => openSheet('routine', { id: r.id })}>
        <span class="routine-time">${r.start_time ? r.start_time.slice(0, 5) : 'flexibel'}</span>
        <div class="grow"><div>${areaById(r.area_id)?.icon || ''} ${r.title}</div>
          <div class="muted small">${r.duration_min} Min. · ${r.weekdays.length === 7 ? 'täglich' : WEEKDAYS.filter(([n]) => r.weekdays.includes(n)).map(([, l]) => l).join(' ')}</div></div>
        <button class="link" onClick=${e => { e.stopPropagation(); saveRoutine(r.id, { active: !r.active }); }}>${r.active ? 'Pausieren' : 'Aktivieren'}</button>
      </div>`)}
      <div class="field-row">
        <label class="field"><span>Mein Tag beginnt</span><input type="time" value=${daySettings().day_start} onChange=${e => e.target.value && saveSettings({ day_start: e.target.value })} /></label>
        <label class="field"><span>und endet</span><input type="time" value=${daySettings().day_end} onChange=${e => e.target.value && saveSettings({ day_end: e.target.value })} /></label>
      </div>
      <p class="muted small">Daraus entsteht morgens dein Tagesplan – mit der Sekretärin (Kurzbefehl „Tagesplan“) oder automatisch auf „Heute“.</p>
    <//>

    ${backend.kind === 'supabase' && html`<${Section} title="Schlüssel für Kurzbefehl, Widget und Claude">
      ${tokens.map(t => html`<div class="token-row" key=${t.id}>
        <span>${t.kind === 'agent' ? '🤖' : '📱'}</span>
        <div class="grow"><div>${t.name}</div><div class="muted small">${t.last_used_at ? `zuletzt benutzt ${new Date(t.last_used_at).toLocaleString('de-DE')}` : 'noch nie benutzt'}</div></div>
        <button class="link danger" onClick=${() => confirm(`„${t.name}“ widerrufen?`) && revokeToken(t)}>Widerrufen</button>
      </div>`)}
      <div class="btn-row">
        <button class="btn small" onClick=${() => openSheet('newToken', { kind: 'geraet' })}>📱 Geräte-Schlüssel</button>
        <button class="btn small" onClick=${() => openSheet('newToken', { kind: 'agent' })}>🤖 Claude-Schlüssel</button>
      </div>
      <p class="muted small">Geräte-Schlüssel: für Kurzbefehl „Reinlabern“ und das Widget. Claude-Schlüssel: für die Routine, die einsortiert und plant.</p>
    <//>`}

    <${Section} title="Konto & Daten">
      <div class="muted small">${backend.kind === 'demo' ? 'Demo-Modus – Daten nur in diesem Browser.' : `Angemeldet als ${user?.email || '–'}`}</div>
      <div class="btn-row">
        <button class="btn small ghost" onClick=${exportAll}>Alle Daten exportieren</button>
        ${backend.kind === 'demo'
          ? html`<button class="btn small ghost" onClick=${() => confirm('Demo beenden und Demo-Daten löschen?') && leaveDemo()}>Demo beenden</button>`
          : html`<button class="btn small ghost" onClick=${signOut}>Abmelden</button>`}
      </div>
    <//>
    <p class="footnote">Life-RPG · Version ${APP_VERSION}</p>
  </div>`;
}
