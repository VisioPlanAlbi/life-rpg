// Zentraler Zustand + alle Aktionen. Die Oberfläche liest nur von hier.
import { useEffect, useState } from 'preact/hooks';
import { supabaseBackend, demoBackend } from './db.js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { today, addDays, DEFAULT_AREAS, pickCard, xpForTask, XP, randomToken, sha256hex, buildPlan } from './logic.js';

const EMPTY = { areas: [], goals: [], quests: [], tasks: [], events: [], inbox: [], parsed: [], card: null, xp: [], tokens: [], routines: [], plan: [], settings: null };

export const state = {
  phase: 'boot',            // boot | setup | login | app
  backend: null,
  user: null,
  data: { ...EMPTY },
  tab: 'heute',
  sheet: null,              // { type, ...props }
  toast: null,
  busy: false,
  lastLoad: 0,
};

const subs = new Set();
export function set(patch) { Object.assign(state, typeof patch === 'function' ? patch(state) : patch); subs.forEach(f => f()); }
export function useStore() {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force(x => x + 1); subs.add(f); f(); return () => subs.delete(f); }, []);
  return state;
}

let toastTimer;
export function toast(text, kind = 'info') {
  clearTimeout(toastTimer);
  set({ toast: { text, kind } });
  toastTimer = setTimeout(() => set({ toast: null }), 2600);
}
const fail = (e) => { console.error(e); toast(e.message || 'Fehler', 'error'); };
const db = () => state.backend;

// ---------- Start ----------
function config() {
  let local = {};
  try { local = JSON.parse(localStorage.getItem('lrpg-config') || '{}'); } catch {}
  return { url: SUPABASE_URL || local.url, key: SUPABASE_KEY || local.key, demo: local.demo };
}

export async function boot() {
  const c = config();
  try {
    if (c.demo) return startWith(demoBackend());
    if (!c.url || !c.key) return set({ phase: 'setup' });
    const b = await supabaseBackend(c.url, c.key);
    b.onAuth(s => { if (!s && state.phase === 'app') set({ phase: 'login', user: null }); });
    const s = await b.session();
    if (!s) return set({ phase: 'login', backend: b });
    startWith(b, s.user);
  } catch (e) { fail(e); set({ phase: 'setup' }); }
}

async function startWith(backend, user) {
  set({ backend, user: user || null, phase: 'app' });
  await load();
  backend.realtime(() => scheduleReload());
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - state.lastLoad > 30e3) load(); });
}

let reloadTimer;
function scheduleReload() { clearTimeout(reloadTimer); reloadTimer = setTimeout(load, 800); }

export function saveConfig(url, key) {
  localStorage.setItem('lrpg-config', JSON.stringify({ url: url.trim(), key: key.trim() }));
  boot();
}
export function startDemo() { localStorage.setItem('lrpg-config', JSON.stringify({ demo: true })); boot(); }
export function leaveDemo() { db()?.reset?.(); localStorage.removeItem('lrpg-config'); location.reload(); }

export async function signIn(email, password) {
  try {
    set({ busy: true });
    await db().signIn(email, password);
    const s = await db().session();
    await startWith(db(), s.user);
  } catch (e) { fail(e); } finally { set({ busy: false }); }
}
export async function signOut() { await db().signOut(); location.reload(); }

// ---------- Laden ----------
export async function load() {
  const b = db(); if (!b) return;
  try {
    const T = today(), since14 = new Date(Date.now() - 14 * 864e5).toISOString(), since7 = new Date(Date.now() - 7 * 864e5).toISOString();
    let [areas, goals, quests, tasks, events, inbox, parsed, cards, xp, tokens, routines, plan, settings] = await Promise.all([
      b.select('areas', { order: ['sort'] }),
      b.select('goals', { neq: { status: 'archiviert' }, order: ['sort'] }),
      b.select('quests', { neq: { status: 'archiviert' } }),
      b.select('tasks', { neq: { status: 'geloescht' }, order: ['created_at'] }),
      b.select('events', { gte: { starts_at: new Date(addDays(T, -1) + 'T00:00:00').toISOString() }, order: ['starts_at'] }),
      b.select('inbox', { gte: { created_at: since14 }, order: ['created_at'] }),
      b.select('parsed_items', { gte: { created_at: since7 }, order: ['created_at', false] }),
      b.select('daily_cards', { eq: { day: T } }),
      b.select('xp_events', {}),
      b.select('api_tokens', { order: ['created_at'] }),
      b.select('routines', { order: ['sort'] }).catch(() => []),
      b.select('plan_blocks', { eq: { day: T }, order: ['starts_at'] }).catch(() => []),
      b.select('settings', {}).catch(() => []),
    ]);
    if (!areas.length) areas = await seedAreas();
    set({ data: { areas, goals, quests, tasks, events, inbox, parsed, card: cards[0] || null, xp, tokens, routines, plan, settings: settings[0] || null }, lastLoad: Date.now() });
  } catch (e) { fail(e); }
}

async function seedAreas() {
  const out = [];
  for (const [i, a] of DEFAULT_AREAS.entries()) out.push(await db().insert('areas', { ...a, sort: i }));
  return out;
}

// Lokales Update ohne Neuladen
function patchList(key, row) {
  const list = state.data[key];
  const i = list.findIndex(x => x.id === row.id);
  const next = i >= 0 ? list.map(x => (x.id === row.id ? row : x)) : [...list, row];
  set({ data: { ...state.data, [key]: next } });
}

// ---------- Abgeleitete Werte ----------
export const areaById = id => state.data.areas.find(a => a.id === id);
export const taskById = id => state.data.tasks.find(t => t.id === id);

export function xpByArea(days) {
  const since = days ? Date.now() - days * 864e5 : 0;
  const out = {};
  for (const e of state.data.xp) if (!since || new Date(e.created_at) >= since) out[e.area_id] = (out[e.area_id] || 0) + e.amount;
  return out;
}
export const totalXp = () => state.data.xp.reduce((s, e) => s + e.amount, 0);
export const xpToday = () => state.data.xp.filter(e => e.created_at && new Date(e.created_at).toLocaleDateString('sv-SE') === today()).reduce((s, e) => s + e.amount, 0);

function cardCtx(card) {
  return { day: today(), xp30: xpByArea(30), energy: card?.energy || 'mittel', freeMinutes: card?.free_minutes || 120, quests: state.data.quests };
}

// Tageskarte: von Claude, sonst automatisch berechnet (wird erst bei Interaktion gespeichert)
export function currentCard() {
  const c = state.data.card;
  if (c && (c.main_task_id || c.side_task_ids?.length)) return { ...c, auto: false };
  const { main, side } = pickCard(state.data.tasks, cardCtx(c));
  return { day: today(), main_task_id: main?.id || null, side_task_ids: side.map(t => t.id), reasons: {}, summary: null,
           energy: c?.energy, free_minutes: c?.free_minutes, rerolls: c?.rerolls || 0, auto: true, id: c?.id };
}

async function saveCard(patch) {
  const base = currentCard();
  const row = { day: today(), main_task_id: base.main_task_id, side_task_ids: base.side_task_ids, reasons: base.reasons,
                summary: base.summary, energy: base.energy, free_minutes: base.free_minutes, rerolls: base.rerolls,
                created_by: base.auto ? 'app' : (state.data.card?.created_by || 'claude'), ...patch };
  const saved = await db().upsert('daily_cards', row, state.backend.kind === 'supabase' ? 'user_id,day' : 'day');
  set({ data: { ...state.data, card: saved } });
}

// ---------- Aktionen: Erfassen ----------
export async function capture(text) {
  const t = text.trim(); if (!t) return false;
  try {
    const row = await db().insert('inbox', { text: t, source: 'app' });
    patchList('inbox', row);
    toast('In der Inbox – Claude sortiert beim nächsten Lauf.');
    return true;
  } catch (e) { fail(e); return false; }
}

// Antwort auf eine Rückfrage von Claude: landet als Inbox-Eintrag mit Verweis auf die Frage
export async function answerQuestion(p, text) {
  const t = text.trim(); if (!t) return false;
  try {
    const row = await db().insert('inbox', { text: t, source: 'antwort', reply_to: p.id });
    patchList('inbox', row);
    await confirmParsed(p, { antwort: t });
    toast('Antwort gespeichert – Claude kümmert sich beim nächsten Lauf darum.');
    return true;
  } catch (e) { fail(e); return false; }
}

export async function deleteInbox(item) {
  try { await db().remove('inbox', item.id); set({ data: { ...state.data, inbox: state.data.inbox.filter(x => x.id !== item.id) } }); }
  catch (e) { fail(e); }
}

// ---------- Aktionen: Aufgaben ----------
export async function completeTask(t) {
  try {
    const card = currentCard();
    const amount = xpForTask(t, card);
    const row = await db().update('tasks', t.id, { status: 'erledigt', completed_at: new Date().toISOString() });
    patchList('tasks', row);
    const xp = await db().insert('xp_events', { area_id: t.area_id, task_id: t.id, amount, reason: 'erledigt' });
    set({ data: { ...state.data, xp: [...state.data.xp, xp] } });
    toast(`+${amount} XP · ${areaById(t.area_id)?.name || 'erledigt'}`, 'xp');
    if (card.auto && (card.main_task_id === t.id || card.side_task_ids.includes(t.id))) await saveCard({});
  } catch (e) { fail(e); }
}

export async function reopenTask(t) {
  try {
    const row = await db().update('tasks', t.id, { status: 'offen', completed_at: null });
    patchList('tasks', row);
    const gained = state.data.xp.filter(e => e.task_id === t.id).reduce((s, e) => s + e.amount, 0);
    if (gained > 0) {
      const xp = await db().insert('xp_events', { area_id: t.area_id, task_id: t.id, amount: -gained, reason: 'wieder geöffnet' });
      set({ data: { ...state.data, xp: [...state.data.xp, xp] } });
    }
  } catch (e) { fail(e); }
}

export async function saveTask(id, patch) {
  try {
    const row = id ? await db().update('tasks', id, patch) : await db().insert('tasks', { source: 'app', ...patch });
    patchList('tasks', row);
    return row;
  } catch (e) { fail(e); }
}

export async function letGo(t) { // bewusst loslassen = kleine Belohnung
  await saveTask(t.id, { status: 'geloescht' });
  set({ data: { ...state.data, tasks: state.data.tasks.filter(x => x.id !== t.id) } });
  const xp = await db().insert('xp_events', { area_id: t.area_id, task_id: t.id, amount: XP.loslassen, reason: 'losgelassen' });
  set({ data: { ...state.data, xp: [...state.data.xp, xp] } });
  toast(`Losgelassen · +${XP.loslassen} XP`, 'xp');
}

// ---------- Aktionen: Vorschläge (z. B. aus Meeting-Transkripten) ----------
export async function acceptSuggestion(t) {
  await saveTask(t.id, { status: 'offen' });
  toast('Übernommen.');
}
export async function rejectSuggestion(t) {
  await saveTask(t.id, { status: 'geloescht' });
  set({ data: { ...state.data, tasks: state.data.tasks.filter(x => x.id !== t.id) } });
}

// ---------- Aktionen: Bestätigen ----------
export async function confirmParsed(p, correction) {
  try {
    const row = await db().update('parsed_items', p.id, { confirmed: true, confirmed_at: new Date().toISOString(), ...(correction ? { correction } : {}) });
    patchList('parsed', row);
  } catch (e) { fail(e); }
}

// ---------- Aktionen: Tageskarte ----------
export async function setEnergy(energy, freeMinutes) {
  try {
    const card = currentCard();
    const patch = { energy, free_minutes: freeMinutes };
    if (energy === 'niedrig') { // bei wenig Energie leichter planen
      const { main, side } = pickCard(state.data.tasks, { ...cardCtx(card), energy, freeMinutes });
      const reasons = {};
      if (main) reasons[main.id] = 'An niedrige Energie angepasst.';
      Object.assign(patch, { main_task_id: main?.id || null, side_task_ids: side.map(t => t.id), reasons });
    }
    await saveCard(patch);
  } catch (e) { fail(e); }
}

export async function reroll(index) {
  try {
    const card = currentCard();
    if ((card.rerolls || 0) >= 2) return toast('Heute schon zweimal neu gewürfelt – vertrau der Karte.');
    const keep = [card.main_task_id, ...card.side_task_ids].filter(Boolean);
    const seen = [...keep, ...(card.reasons?._verworfen || [])];
    const { main: alt } = pickCard(state.data.tasks, cardCtx(card), seen);
    if (!alt) return toast('Keine weitere passende Aufgabe offen.');
    const side = [...card.side_task_ids];
    const dropped = side[index];
    side[index] = alt.id;
    const reasons = { ...card.reasons, [alt.id]: 'Neu gewürfelt.', _verworfen: [...(card.reasons?._verworfen || []), dropped] };
    await saveCard({ side_task_ids: side, reasons, rerolls: (card.rerolls || 0) + 1 });
  } catch (e) { fail(e); }
}

export async function promoteToMain(taskId) {
  const card = currentCard();
  const side = card.side_task_ids.filter(id => id !== taskId);
  if (card.main_task_id) side.unshift(card.main_task_id);
  await saveCard({ main_task_id: taskId, side_task_ids: side.slice(0, 2) });
}

// ---------- Aktionen: Ziele & Quests ----------
export async function saveGoal(id, patch) {
  try { const row = id ? await db().update('goals', id, patch) : await db().insert('goals', patch); patchList('goals', row); return row; }
  catch (e) { fail(e); }
}
export async function saveQuest(id, patch) {
  try { const row = id ? await db().update('quests', id, patch) : await db().insert('quests', patch); patchList('quests', row); return row; }
  catch (e) { fail(e); }
}
export async function goalReached(g) {
  await saveGoal(g.id, { status: g.status === 'erreicht' ? 'aktiv' : 'erreicht' });
  if (g.status !== 'erreicht') {
    const amount = g.parent_id ? 150 : 1000;
    const xp = await db().insert('xp_events', { area_id: g.area_id, amount, reason: g.parent_id ? 'Meilenstein' : 'Jahresziel' });
    set({ data: { ...state.data, xp: [...state.data.xp, xp] } });
    toast(`${g.parent_id ? 'Meilenstein' : 'Jahresziel'} erreicht · +${amount} XP`, 'xp');
  }
}

// ---------- Aktionen: Einstellungen ----------
export async function saveArea(id, patch) {
  try { const row = await db().update('areas', id, patch); patchList('areas', row); } catch (e) { fail(e); }
}

export async function createToken(kind, name) {
  try {
    const token = randomToken();
    const row = await db().insert('api_tokens', { kind, name, token_hash: await sha256hex(token) });
    patchList('tokens', row);
    return token;
  } catch (e) { fail(e); }
}
export async function revokeToken(t) {
  try { const row = await db().update('api_tokens', t.id, { revoked: true }); patchList('tokens', row); toast('Schlüssel widerrufen.'); }
  catch (e) { fail(e); }
}

export async function exportAll() {
  const b = db(), out = { exportiert: new Date().toISOString() };
  for (const t of ['areas', 'identity', 'goals', 'quests', 'recurrences', 'tasks', 'events', 'inbox', 'parsed_items', 'daily_cards', 'xp_events', 'reviews'])
    out[t] = await b.select(t, {});
  const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `life-rpg-${today()}.json` });
  a.click(); URL.revokeObjectURL(a.href);
}

// ---------- Tagesplan & Routinen ----------
export const daySettings = () => ({ day_start: (state.data.settings?.day_start || '07:00').slice(0, 5), day_end: (state.data.settings?.day_end || '22:00').slice(0, 5) });

export async function autoPlan() {
  try {
    const T = today(), card = currentCard(), d = state.data;
    const inCard = [card.main_task_id, ...card.side_task_ids].filter(Boolean);
    const due = d.tasks.filter(t => t.status === 'offen' && t.kind === 'aufgabe' && t.due_date && t.due_date <= T && !inCard.includes(t.id))
      .sort((a, b) => b.importance - a.importance || (a.due_date < b.due_date ? -1 : 1));
    const tasks = [...inCard.map(taskById).filter(t => t && t.status === 'offen'), ...due];
    const now = new Date(), s = daySettings();
    const blocks = buildPlan({ day: T, nowMin: now.getHours() * 60 + now.getMinutes(), dayStart: s.day_start, dayEnd: s.day_end,
      events: d.events, routines: d.routines, tasks });
    const keep = d.plan.filter(b => b.done);
    for (const b of d.plan.filter(b => !b.done)) await db().remove('plan_blocks', b.id);
    const saved = [];
    for (const b of blocks) saved.push(await db().insert('plan_blocks', { ...b, source: 'app' }));
    set({ data: { ...state.data, plan: [...keep, ...saved].sort((a, b) => (a.starts_at < b.starts_at ? -1 : 1)) } });
    toast(blocks.length ? `Plan erstellt: ${blocks.length} Blöcke.` : 'Heute ist kein Platz mehr frei.');
  } catch (e) { fail(e); }
}

export async function clearPlan() {
  try {
    for (const b of state.data.plan.filter(b => !b.done)) await db().remove('plan_blocks', b.id);
    set({ data: { ...state.data, plan: state.data.plan.filter(b => b.done) } });
  } catch (e) { fail(e); }
}

export async function toggleBlock(b) {
  try {
    const done = !b.done;
    const t = b.task_id && taskById(b.task_id);
    if (t) { if (done && t.status !== 'erledigt') await completeTask(t); if (!done && t.status === 'erledigt') await reopenTask(t); }
    patchList('plan', await db().update('plan_blocks', b.id, { done }));
    if (!t && b.art === 'routine') { // Routinen geben kleine XP
      const xp = await db().insert('xp_events', { area_id: b.area_id, amount: done ? XP.kurz : -XP.kurz, reason: `Routine: ${b.title}` });
      set({ data: { ...state.data, xp: [...state.data.xp, xp] } });
      if (done) toast(`+${XP.kurz} XP · Routine`, 'xp');
    }
  } catch (e) { fail(e); }
}

export async function saveRoutine(id, patch) {
  try { const row = id ? await db().update('routines', id, patch) : await db().insert('routines', patch); patchList('routines', row); return row; }
  catch (e) { fail(e); }
}
export async function deleteRoutine(r) {
  try { await db().remove('routines', r.id); set({ data: { ...state.data, routines: state.data.routines.filter(x => x.id !== r.id) } }); }
  catch (e) { fail(e); }
}
export async function saveSettings(patch) {
  try {
    const cur = state.data.settings;
    const row = cur?.id ? await db().update('settings', cur.id, patch) : await db().insert('settings', { ...daySettings(), ...patch });
    set({ data: { ...state.data, settings: row } });
  } catch (e) { fail(e); }
}

export const openSheet = (type, props = {}) => set({ sheet: { type, ...props } });
export const closeSheet = () => set({ sheet: null });
export const setTab = tab => { set({ tab }); window.scrollTo(0, 0); };
