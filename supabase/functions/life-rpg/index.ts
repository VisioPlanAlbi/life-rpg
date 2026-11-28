// Life-RPG-Anbindung für Claude (MCP-Server, "Streamable HTTP", ohne Streaming).
// Läuft als Supabase Edge Function. Adresse für Claude:
//   https://<projekt>.supabase.co/functions/v1/life-rpg/<Claude-Schlüssel aus der App>
// Der Schlüssel in der Adresse ist das einzige Geheimnis. Er wird an die Datenbank-Funktionen
// agent_context / agent_apply weitergereicht, die ihn prüfen. Die Funktion selbst speichert nichts.
// WICHTIG: In Supabase bei dieser Funktion "Verify JWT" ausschalten.

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
// Öffentlicher Schlüssel (darf im Code stehen; Zugriff regelt der Claude-Schlüssel)
const PUBLIC_KEY = 'sb_publishable_GPXPbKvdEoTf-kw-1eEU3g_yr_aBEOv';

const INSTRUCTIONS = `Life-RPG ist das persönliche Organisationssystem des Nutzers (Aufgaben, Termine, Ideen, Ziele, Tageskarte).
Rufe zuerst life_rpg_ueberblick auf, um Bereiche, Ziele, Quests und offene Aufgaben mit ihren IDs zu kennen.
Speichere mit life_rpg_speichern. Frage kurz nach, wenn etwas Wichtiges fehlt (z. B. Uhrzeit eines Termins),
statt zu raten. Bestätige danach in einem Satz, was gespeichert wurde.`;

const ITEM_HELP = `Jedes item: {"kind": ..., "data": {...}, "ref": "a1" (optional, für Verweise im selben Aufruf)}.
kind und data:
- "aufgabe": title, area_id, due_date (YYYY-MM-DD), importance 1-3, effort kurz|mittel|lang, energy leicht|fokus, quest_id, goal_id, notes
- "idee" / "notiz": title, notes, area_id  (landet im Archiv "Irgendwann")
- "termin": title, starts_at ("YYYY-MM-DDTHH:MM" Ortszeit Berlin oder "YYYY-MM-DD" ganztägig), ends_at, location, area_id.
   Wurde der Termin vorher im Google-Kalender angelegt: zusätzlich source:"gcal", external_id:<Google-Termin-ID>, kalender:true
- "ziel": title, area_id, outcome, year, target_date, parent_id (= Jahresziel-ID → dann ist es ein Meilenstein)
- "quest": title, area_id, goal_id, notes
- "ziel_aendern": goal_id + zu ändernde Felder (title, outcome, target_date, status aktiv|erreicht|archiviert, year, area_id)
- "quest_aendern": quest_id + zu ändernde Felder (title, notes, status aktiv|geparkt|erledigt|archiviert, goal_id, area_id)
- "befehl": task_id + action erledigt|loeschen|parken|aktivieren|verschieben|aktualisieren (+ due_date, title, notes, importance)
- "routine": title, start_time ("HH:MM", leer = flexibel), duration_min, weekdays (ISO 1=Mo … 7=So), area_id
- "routine_aendern": routine_id + zu ändernde Felder (title, start_time, duration_min, weekdays, active)
Bereich: area_id aus dem Überblick, alternativ data.area mit dem Namen.
Verbesserungswünsche für die App selbst: kind "idee", title beginnt mit "App: ", data.source "app-wunsch".`;

const TOOLS = [
  {
    name: 'life_rpg_ueberblick',
    description: 'Aktueller Stand im Life-RPG: heutiges Datum und Uhrzeit, Tagesrahmen, Tageskarte, Tagesplan, Routinen, offene Aufgaben, Termine der nächsten 30 Tage, Ziele mit Meilensteinen, Quests, Lebensbereiche (mit IDs), offene Vorschläge und wartende Inbox-Einträge. Vor dem Speichern aufrufen, um IDs zu kennen.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'life_rpg_speichern',
    description: 'Legt Aufgaben, Termine, Ideen, Notizen, Ziele, Meilensteine und Quests im Life-RPG an oder ändert sie; kann auch die heutige Tageskarte setzen.\n' + ITEM_HELP,
    inputSchema: {
      type: 'object',
      properties: {
        items: { type: 'array', description: 'Einträge, siehe Beschreibung', items: { type: 'object' } },
        tagesplan: {
          type: 'object',
          description: 'Optional: Tagesplan speichern (ersetzt alle noch nicht abgehakten Blöcke des Tages): {"tag":"YYYY-MM-DD","bloecke":[{"start":"HH:MM","ende":"HH:MM","titel":"...","art":"routine|aufgabe|pause|fokus|sonstiges","task_id":"<id|ref>","routine_id":"<id>"}]}. Termine sind keine Blöcke.',
        },
        tageskarte: {
          type: 'object',
          description: 'Optional: Tageskarte für heute setzen: {"main": task_id|ref, "side": [ids], "reasons": {id: "Satz"}, "summary": "Satz"}',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'life_rpg_inbox',
    description: 'Wirft einen frei formulierten Text in die Inbox; die automatische Routine sortiert ihn später ein. Nur nutzen, wenn du etwas nicht selbst sauber einordnen kannst.',
    inputSchema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'], additionalProperties: false },
  },
];

async function rpc(name: string, body: Record<string, unknown>) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: PUBLIC_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Datenbank ${res.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

// Überblick kompakt aufbereiten (IDs bleiben, damit Claude sie zum Ändern nutzen kann)
function summarize(ctx: any) {
  const titleOf = (id: string) => ctx.offene_aufgaben.find((t: any) => t.id === id)?.titel ?? id;
  const card = (ctx.letzte_karten || []).find((k: any) => k.tag === ctx.heute);
  const goals = ctx.ziele.filter((g: any) => !g.parent_id).map((g: any) => ({
    ...g, meilensteine: ctx.ziele.filter((m: any) => m.parent_id === g.id),
  }));
  return {
    jetzt: ctx.jetzt, heute: ctx.heute,
    tageskarte: card ? { haupt: titleOf(card.haupt), neben: (card.neben || []).map(titleOf) } : null,
    bereiche: ctx.bereiche,
    ziele: goals,
    quests: ctx.quests,
    offene_aufgaben: ctx.offene_aufgaben,
    termine: ctx.termine,
    vorschlaege_offen: ctx.vorschlaege_offen,
    inbox_wartet: (ctx.inbox_neu || []).map((i: any) => i.text),
    irgendwann_anzahl: (ctx.irgendwann || []).length,
    routinen: ctx.routinen || [],
    tagesplan_heute: ctx.tagesplan_heute || [],
  };
}

async function callTool(token: string, name: string, args: any) {
  if (name === 'life_rpg_ueberblick') {
    return summarize(await rpc('agent_context', { p_token: token }));
  }
  if (name === 'life_rpg_speichern') {
    const items = (args?.items || []).map((it: any) => ({
      ...it, data: { source: 'claude-chat', ...(it.data || {}) },
    }));
    const payload: any = { items };
    if (args?.tagesplan) payload.tagesplan = { quelle: 'claude-chat', ...args.tagesplan };
    if (args?.tageskarte) {
      const ctx = await rpc('agent_context', { p_token: token });
      payload.daily_card = { day: ctx.heute, ...args.tageskarte };
    }
    return await rpc('agent_apply', { p_token: token, p_payload: payload });
  }
  if (name === 'life_rpg_inbox') {
    return await rpc('agent_apply', { p_token: token, p_payload: { items: [
      { kind: 'inbox', data: { text: String(args?.text || ''), source: 'claude-chat' } },
    ] } });
  }
  throw new Error(`Unbekanntes Werkzeug: ${name}`);
}

async function handle(token: string, msg: any) {
  const { id, method, params } = msg;
  if (id === undefined || id === null) return null; // Benachrichtigung, keine Antwort
  try {
    if (method === 'initialize') {
      return { jsonrpc: '2.0', id, result: {
        protocolVersion: params?.protocolVersion || '2025-03-26',
        capabilities: { tools: {} },
        serverInfo: { name: 'life-rpg', version: '1.0.0' },
        instructions: INSTRUCTIONS,
      } };
    }
    if (method === 'ping') return { jsonrpc: '2.0', id, result: {} };
    if (method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
    if (method === 'tools/call') {
      try {
        const out = await callTool(token, params?.name, params?.arguments);
        return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(out) }] } };
      } catch (e) {
        return { jsonrpc: '2.0', id, result: { isError: true, content: [{ type: 'text', text: String((e as Error).message) }] } };
      }
    }
    return { jsonrpc: '2.0', id, error: { code: -32601, message: `Methode nicht unterstützt: ${method}` } };
  } catch (e) {
    return { jsonrpc: '2.0', id, error: { code: -32603, message: String((e as Error).message) } };
  }
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, DELETE',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  const parts = new URL(req.url).pathname.split('/').filter(Boolean);
  const token = parts[parts.length - 1];
  if (!token || !token.startsWith('lrpg_')) {
    return new Response('Schlüssel fehlt in der Adresse', { status: 401, headers: CORS });
  }
  if (req.method !== 'POST') {
    return new Response('Nur POST', { status: 405, headers: { ...CORS, Allow: 'POST' } });
  }
  let body: any;
  try { body = await req.json(); } catch {
    return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Ungültiges JSON' } }, { status: 400, headers: CORS });
  }
  const batch = Array.isArray(body);
  const results = (await Promise.all((batch ? body : [body]).map((m: any) => handle(token, m)))).filter(Boolean);
  if (!results.length) return new Response(null, { status: 202, headers: CORS });
  return Response.json(batch ? results : results[0], { headers: CORS });
});
