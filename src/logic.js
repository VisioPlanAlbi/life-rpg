// Reine Logik ohne Oberfläche: Datum, Punkte, XP, Level.

export const DEFAULT_AREAS = [
  { name: 'Körper & Gesundheit', icon: '💪', color: '#ef6461' },
  { name: 'Geist & Wachstum', icon: '🧠', color: '#9b87f5' },
  { name: 'Partnerschaft', icon: '❤️', color: '#f06aa6' },
  { name: 'Familie & Freunde', icon: '🫂', color: '#f59e42' },
  { name: 'Beruf & Karriere', icon: '💼', color: '#3b9eff' },
  { name: 'Finanzen', icon: '💰', color: '#2fbf71' },
  { name: 'Kreativität & Freizeit', icon: '🎨', color: '#e2b93b' },
  { name: 'Zuhause & Umfeld', icon: '🏡', color: '#22b8cf' },
];

// ---------- Datum (immer lokale Zeit, Format YYYY-MM-DD) ----------
export const ymd = (d = new Date()) => d.toLocaleDateString('sv-SE');
export const today = () => ymd();
export const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
export const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);

const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const WD_LONG = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MON = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
const MON_LONG = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

export function longDate(s = today()) {
  const d = new Date(s + 'T12:00:00');
  return `${WD_LONG[d.getDay()]}, ${d.getDate()}. ${MON_LONG[d.getMonth()]}`;
}

// "heute", "morgen", "Mi 6.1.", "überfällig seit 2 Tagen"
export function relDate(s) {
  if (!s) return '';
  const n = daysBetween(today(), s);
  if (n === 0) return 'heute';
  if (n === 1) return 'morgen';
  if (n === -1) return 'gestern';
  if (n < -1) return `seit ${-n} Tagen`;
  const d = new Date(s + 'T12:00:00');
  if (n < 7) return `${WD[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}.`;
  return `${d.getDate()}. ${MON[d.getMonth()]}`;
}

export function timeOf(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}

export function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Gute Nacht';
  if (h < 11) return 'Guten Morgen';
  if (h < 17) return 'Hallo';
  return 'Guten Abend';
}

// ---------- XP und Level ----------
export const XP = { main: 50, side: 20, kurz: 10, mittel: 20, lang: 40, quick: 5, loslassen: 5 };

export function xpForTask(task, card) {
  if (card?.main_task_id === task.id) return XP.main;
  if (card?.side_task_ids?.includes(task.id)) return XP.side;
  return XP[task.effort] ?? XP.mittel;
}

// Level n braucht insgesamt 50·n·(n-1) XP: 0, 100, 300, 600, 1000 …
export function levelInfo(total) {
  let n = 1;
  while (50 * (n + 1) * n <= total) n++;
  const base = 50 * n * (n - 1), next = 50 * (n + 1) * n;
  return { level: n, into: total - base, need: next - base, pct: (total - base) / (next - base) };
}

// ---------- Tageskarte: Punkte je Aufgabe (wie im Konzept) ----------
// Punkte = Wichtigkeit · (1 + Dringlichkeit + Zielbezug + Vernachlässigung) · Passung
export function scoreTask(t, ctx) {
  const { day, xp30 = {}, energy = 'mittel', freeMinutes = 120, quests = [] } = ctx;
  let urg = 0;
  if (t.due_date) {
    const n = daysBetween(day, t.due_date);
    if (n < 0) urg = 3;
    else if (n <= 3) urg = 3 - n * 0.75;
    else if (n <= 7) urg = 0.3;
  }
  const quest = quests.find(q => q.id === t.quest_id);
  const goal = t.goal_id || quest?.goal_id ? 0.5 : 0;
  const max = Math.max(1, ...Object.values(xp30));
  const neglect = t.area_id ? ((max - (xp30[t.area_id] || 0)) / max) * 0.5 : 0;
  let fit = 1;
  if (energy === 'niedrig' && t.energy === 'fokus') fit *= 0.5;
  if (energy === 'hoch' && t.energy === 'fokus') fit *= 1.15;
  if (t.effort === 'lang' && freeMinutes < 90) fit *= 0.6;
  if (t.effort === 'kurz' && freeMinutes < 45) fit *= 1.2;
  return (t.importance || 2) * (1 + urg + goal + neglect) * fit;
}

// Wählt Haupt- und zwei Nebenquests; Nebenquests aus anderen Bereichen.
export function pickCard(tasks, ctx, exclude = []) {
  const open = tasks.filter(t => t.status === 'offen' && t.kind === 'aufgabe' && !exclude.includes(t.id));
  const ranked = open.map(t => ({ t, s: scoreTask(t, ctx) })).sort((a, b) => b.s - a.s);
  if (!ranked.length) return { main: null, side: [] };
  const main = ranked[0].t;
  const side = [];
  const usedAreas = new Set([main.area_id]);
  for (const { t } of ranked.slice(1)) {
    if (side.length >= 2) break;
    if (t.area_id && usedAreas.has(t.area_id)) continue;
    side.push(t); usedAreas.add(t.area_id);
  }
  for (const { t } of ranked.slice(1)) { // Auffüllen, falls zu wenige Bereiche
    if (side.length >= 2) break;
    if (!side.includes(t)) side.push(t);
  }
  return { main, side };
}

// ---------- Kleinkram ----------
export function randomToken() {
  const b = crypto.getRandomValues(new Uint8Array(24));
  return 'lrpg_' + btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function sha256hex(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export const uuid = () => crypto.randomUUID();

// ---------- Tagesplan ----------
export const EFFORT_MIN = { kurz: 20, mittel: 45, lang: 90 };
export const WEEKDAYS = [[1, 'Mo'], [2, 'Di'], [3, 'Mi'], [4, 'Do'], [5, 'Fr'], [6, 'Sa'], [7, 'So']];
export const isoWeekday = (day = today()) => { const d = new Date(day + 'T12:00:00').getDay(); return d === 0 ? 7 : d; };
export const toMin = hhmm => { const [h, m] = String(hhmm || '0:0').slice(0, 5).split(':').map(Number); return h * 60 + (m || 0); };
export const fmtMin = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const atMin = (day, m) => new Date(`${day}T${fmtMin(m)}:00`).toISOString();

// Minute des Tages (0–1440) eines Zeitpunkts, begrenzt auf den Tag
function minuteOf(iso, day) {
  const d = new Date(iso);
  if (ymd(d) < day) return 0;
  if (ymd(d) > day) return 1440;
  return d.getHours() * 60 + d.getMinutes();
}

// Einfacher Planer ohne Claude: Termine sind fest, Routinen zur Wunschzeit,
// dann Hauptquest, Nebenquests, Fälliges in die frühesten freien Lücken. Max. 75 % der freien Zeit.
export function buildPlan({ day, nowMin = 0, dayStart = '07:00', dayEnd = '22:00', events = [], routines = [], tasks = [], gap = 10 }) {
  const start = Math.max(toMin(dayStart), Math.ceil(nowMin / 15) * 15);
  const end = toMin(dayEnd);
  const busy = events.filter(e => !e.all_day).map(e => {
    const s = minuteOf(e.starts_at, day);
    return [s, e.ends_at ? minuteOf(e.ends_at, day) : s + 60];
  });
  const blocks = [];
  const fits = (s, dur) => s >= start && s + dur <= end && busy.every(([a, b]) => s + dur + gap <= a || s >= b + gap);
  const findSlot = (from, dur, until = end) => {
    for (let t = Math.max(from, start); t + dur <= until; t += 5) if (fits(t, dur)) return t;
    return null;
  };
  const add = (s, dur, b) => { busy.push([s, s + dur]); blocks.push({ ...b, s, e: s + dur }); };
  const freeBefore = (() => { // freie Zeit im Rahmen, ohne Termine
    let free = Math.max(0, end - start);
    for (const [a, b] of busy) free -= Math.max(0, Math.min(b, end) - Math.max(a, start));
    return free;
  })();
  let budget = Math.round(freeBefore * 0.75);

  const wd = isoWeekday(day);
  const todays = routines.filter(r => r.active !== false && (r.weekdays || []).includes(wd));
  // 1. Routinen mit Wunschzeit (verpasste Wunschzeiten fallen weg)
  for (const r of todays.filter(r => r.start_time).sort((a, b) => toMin(a.start_time) - toMin(b.start_time))) {
    const want = toMin(r.start_time);
    if (want < start - 30) continue;
    const s = findSlot(want, r.duration_min);
    if (s != null) { add(s, r.duration_min, { title: r.title, art: 'routine', routine_id: r.id, area_id: r.area_id }); budget -= r.duration_min; }
  }
  // 2. Mittagspause, falls keine Routine dafür existiert
  if (!todays.some(r => /mittag|essen|lunch/i.test(r.title)) && start < 13 * 60 + 30) {
    const s = findSlot(12 * 60, 45, 15 * 60);
    if (s != null) add(s, 45, { title: 'Mittagspause', art: 'pause' });
  }
  // 3. Aufgaben in Reihenfolge der Wichtigkeit
  for (const t of tasks) {
    const dur = EFFORT_MIN[t.effort] || 45;
    if (dur > budget) continue;
    const s = findSlot(start, dur);
    if (s != null) { add(s, dur, { title: t.title, art: 'aufgabe', task_id: t.id, area_id: t.area_id }); budget -= dur; }
  }
  // 4. Flexible Routinen in die nächste Lücke
  for (const r of todays.filter(r => !r.start_time)) {
    const s = findSlot(start, r.duration_min);
    if (s != null) add(s, r.duration_min, { title: r.title, art: 'routine', routine_id: r.id, area_id: r.area_id });
  }
  return blocks.sort((a, b) => a.s - b.s).map(({ s, e, ...b }) => ({ ...b, day, starts_at: atMin(day, s), ends_at: atMin(day, e) }));
}
