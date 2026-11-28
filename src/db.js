// Zwei austauschbare Datenquellen mit gleicher Schnittstelle:
//  - Supabase (echt, synchronisiert über alle Geräte)
//  - Demo (nur in diesem Browser, zum Ausprobieren)
import { today, addDays, uuid, DEFAULT_AREAS } from './logic.js';

// Filter: { eq:{col:v}, neq:{}, gte:{}, lte:{}, in:{col:[..]}, order:['col', asc] }
function matches(row, f) {
  for (const [k, v] of Object.entries(f.eq || {})) if (row[k] !== v) return false;
  for (const [k, v] of Object.entries(f.neq || {})) if (row[k] === v) return false;
  for (const [k, v] of Object.entries(f.gte || {})) if (!(row[k] >= v)) return false;
  for (const [k, v] of Object.entries(f.lte || {})) if (!(row[k] <= v)) return false;
  for (const [k, v] of Object.entries(f.in || {})) if (!v.includes(row[k])) return false;
  return true;
}

// ======================= Supabase =======================
export async function supabaseBackend(url, key) {
  const { createClient } = await import('@supabase/supabase-js');
  const sb = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } });
  const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
  return {
    kind: 'supabase',
    async session() { return ok(await sb.auth.getSession()).session; },
    async signIn(email, password) { return ok(await sb.auth.signInWithPassword({ email, password })); },
    async signOut() { await sb.auth.signOut(); },
    onAuth(cb) { sb.auth.onAuthStateChange((_e, s) => cb(s)); },
    async select(table, f = {}) {
      let q = sb.from(table).select('*');
      for (const [k, v] of Object.entries(f.eq || {})) q = q.eq(k, v);
      for (const [k, v] of Object.entries(f.neq || {})) q = q.neq(k, v);
      for (const [k, v] of Object.entries(f.gte || {})) q = q.gte(k, v);
      for (const [k, v] of Object.entries(f.lte || {})) q = q.lte(k, v);
      for (const [k, v] of Object.entries(f.in || {})) q = q.in(k, v);
      if (f.order) q = q.order(f.order[0], { ascending: f.order[1] !== false });
      return ok(await q);
    },
    async insert(table, row) { return ok(await sb.from(table).insert(row).select().single()); },
    async update(table, id, patch) { return ok(await sb.from(table).update(patch).eq('id', id).select().single()); },
    async remove(table, id) { ok(await sb.from(table).delete().eq('id', id)); },
    async upsert(table, row, onConflict) { return ok(await sb.from(table).upsert(row, { onConflict }).select().single()); },
    async realtime(cb) {
      sb.channel('alles').on('postgres_changes', { event: '*', schema: 'public' }, cb).subscribe();
    },
  };
}

// ======================= Demo =======================
const DEMO_KEY = 'lrpg-demo-v2';
const DEFAULTS = {
  tasks: { kind: 'aufgabe', importance: 2, effort: 'mittel', energy: 'fokus', status: 'offen', source: 'app' },
  inbox: { status: 'neu', source: 'app' },
  goals: { status: 'aktiv', sort: 0, year: new Date().getFullYear() },
  quests: { status: 'aktiv' },
  parsed_items: { confirmed: false },
  daily_cards: { side_task_ids: [], reasons: {}, rerolls: 0, created_by: 'app' },
  api_tokens: { revoked: false },
  events: { all_day: false, source: 'app' },
  routines: { active: true, sort: 0, duration_min: 30, weekdays: [1, 2, 3, 4, 5, 6, 7] },
  plan_blocks: { done: false, art: 'sonstiges', source: 'app' },
};

export function demoBackend() {
  let db;
  try { db = JSON.parse(localStorage.getItem(DEMO_KEY)); } catch { db = null; }
  if (!db) db = seedDemo();
  const save = () => { try { localStorage.setItem(DEMO_KEY, JSON.stringify(db)); } catch {} };
  save();
  const tbl = t => (db[t] ||= []);
  const stamp = () => new Date().toISOString();
  return {
    kind: 'demo',
    async session() { return { user: { email: 'demo@life-rpg' } }; },
    async signIn() {}, async signOut() {}, onAuth() {},
    async select(table, f = {}) {
      let rows = tbl(table).filter(r => matches(r, f));
      if (f.order) { const [c, asc] = f.order; rows.sort((a, b) => (a[c] > b[c] ? 1 : -1) * (asc === false ? -1 : 1)); }
      return structuredClone(rows);
    },
    async insert(table, row) {
      const r = { id: uuid(), ...(DEFAULTS[table] || {}), ...row, created_at: stamp(), updated_at: stamp() };
      tbl(table).push(r); save(); return structuredClone(r);
    },
    async update(table, id, patch) {
      const r = tbl(table).find(x => x.id === id);
      if (!r) throw new Error('Nicht gefunden');
      Object.assign(r, patch, { updated_at: stamp() }); save(); return structuredClone(r);
    },
    async remove(table, id) { db[table] = tbl(table).filter(x => x.id !== id); save(); },
    async upsert(table, row, onConflict) {
      const keys = onConflict.split(',');
      const r = tbl(table).find(x => keys.every(k => x[k] === row[k]));
      return r ? this.update(table, r.id, row) : this.insert(table, row);
    },
    async realtime() {},
    reset() { localStorage.removeItem(DEMO_KEY); },
  };
}

function seedDemo() {
  const T = today(), now = new Date().toISOString();
  const areas = DEFAULT_AREAS.map((a, i) => ({ id: uuid(), ...a, sort: i, created_at: now, updated_at: now }));
  const A = n => areas.find(a => a.name.startsWith(n)).id;
  const mk = (o) => ({ id: uuid(), created_at: now, updated_at: now, ...o });
  const year = new Date().getFullYear();
  const g1 = mk({ title: 'Halbmarathon unter 2 Stunden', area_id: A('Körper'), year, status: 'aktiv', sort: 0, outcome: 'Zielzeit < 2:00 h' });
  const g1a = mk({ title: '10 km am Stück', parent_id: g1.id, area_id: A('Körper'), year, status: 'erreicht', sort: 0 });
  const g1b = mk({ title: '15 km unter 1:30 h', parent_id: g1.id, area_id: A('Körper'), year, status: 'aktiv', sort: 1 });
  const g2 = mk({ title: 'Blender sicher beherrschen', area_id: A('Kreativ'), year, status: 'aktiv', sort: 1 });
  const q1 = mk({ title: 'Laufplan 8 Wochen', goal_id: g1.id, area_id: A('Körper'), status: 'aktiv' });
  const q2 = mk({ title: 'Quartalsabrechnung Q4', area_id: A('Beruf'), status: 'aktiv' });
  const task = (o) => mk({ kind: 'aufgabe', importance: 2, effort: 'mittel', energy: 'fokus', status: 'offen', source: 'inbox', ...o });
  const tasks = [
    task({ title: 'Quartalsabrechnung Q4 vorbereiten', area_id: A('Beruf'), quest_id: q2.id, due_date: addDays(T, 3), importance: 3, effort: 'lang' }),
    task({ title: 'Monatsrechnung schreiben', area_id: A('Finanzen'), due_date: addDays(T, 2), importance: 3, effort: 'kurz' }),
    task({ title: 'Mama zurückrufen', area_id: A('Familie'), importance: 2, effort: 'kurz', energy: 'leicht' }),
    task({ title: 'Intervalllauf 6 × 400 m', area_id: A('Körper'), quest_id: q1.id, due_date: T, effort: 'mittel', energy: 'leicht' }),
    task({ title: 'Blender: Geometry-Nodes-Tutorial 3', area_id: A('Kreativ'), effort: 'lang', importance: 1 }),
    task({ title: 'Steuerunterlagen sortieren', area_id: A('Finanzen'), due_date: addDays(T, 12) }),
    task({ title: 'Obsidian anschauen', kind: 'idee', status: 'irgendwann', area_id: A('Geist') }),
    task({ title: 'Angebot für Kunde bis Freitag schicken', status: 'vorschlag', source: 'gmail', area_id: A('Beruf'),
           due_date: addDays(T, 5), notes: 'Aus dem Meeting „Weekly Sync“: „Du schickst das Angebot bis Freitag raus.“' }),
  ];
  const ev = mk({ title: 'Friseur', area_id: A('Körper'), starts_at: new Date(addDays(T, 4) + 'T16:00:00').toISOString(), all_day: false, source: 'inbox' });
  const evToday = mk({ title: 'Team-Call', area_id: A('Beruf'), starts_at: new Date(T + 'T10:00:00').toISOString(), all_day: false, source: 'app' });
  const inb1 = mk({ text: 'Nächste Woche Friseur um vier', source: 'kurzbefehl', status: 'verarbeitet' });
  const inb2 = mk({ text: 'Ich muss unbedingt mal wieder Tom anrufen wegen dem Konzert', source: 'kurzbefehl', status: 'neu' });
  const parsed = mk({ inbox_id: inb1.id, kind: 'termin', payload: { title: 'Friseur', starts_at: addDays(T, 4) + 'T16:00', area: 'Körper & Gesundheit' }, confidence: 0.92, target_table: 'events', target_id: ev.id, confirmed: false });
  const inb3 = mk({ text: 'Zahnarzt Donnerstag', source: 'kurzbefehl', status: 'verarbeitet' });
  const frage = mk({ inbox_id: inb3.id, kind: 'frage', payload: { title: 'Zahnarzt', starts_at: addDays(T, 5), optionen: ['9 Uhr', '14 Uhr', 'Ganztägig'] },
    confidence: 0.5, question: 'Um wie viel Uhr ist der Zahnarzt am Donnerstag?', confirmed: false });
  const card = mk({ day: T, main_task_id: tasks[0].id, side_task_ids: [tasks[1].id, tasks[3].id],
    reasons: { [tasks[0].id]: 'In 3 Tagen ist Quartalsende – heute ist genug Zeit für den großen Block.',
               [tasks[1].id]: 'Kurz, aber in 2 Tagen fällig.',
               [tasks[3].id]: 'Bringt dein Halbmarathon-Ziel voran und passt zu mittlerer Energie.' },
    summary: 'Heute zählt die Abrechnung. Dazu zwei schnelle Dinge, die dich entlasten.', rerolls: 0, created_by: 'claude' });
  const routines = [
    mk({ title: 'Morgenroutine', area_id: A('Körper'), start_time: '07:00', duration_min: 30, weekdays: [1, 2, 3, 4, 5, 6, 7], active: true, sort: 0 }),
    mk({ title: 'Inbox leeren', area_id: A('Beruf'), start_time: null, duration_min: 15, weekdays: [1, 2, 3, 4, 5], active: true, sort: 1 }),
    mk({ title: 'Laufen', area_id: A('Körper'), start_time: '18:00', duration_min: 60, weekdays: [1, 3, 5], active: true, sort: 2 }),
  ];
  const past = new Date(Date.now() - 4 * 864e5).toISOString();
  const xp = [mk({ area_id: A('Körper'), amount: 120, reason: 'Demo', created_at: past }), mk({ area_id: A('Beruf'), amount: 260, reason: 'Demo', created_at: past }),
              mk({ area_id: A('Kreativ'), amount: 60, reason: 'Demo', created_at: past })];
  return { areas, goals: [g1, g1a, g1b, g2], quests: [q1, q2], tasks, events: [ev, evToday], inbox: [inb1, inb2, inb3],
           parsed_items: [parsed, frage], daily_cards: [card], xp_events: xp, reviews: [], api_tokens: [], identity: [], recurrences: [], routines, plan_blocks: [], settings: [] };
}
