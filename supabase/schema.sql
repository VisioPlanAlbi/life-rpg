-- =====================================================================
-- Life-RPG – Datenbank-Schema (Phase 1, enthält bereits alle Tabellen)
-- Einmal komplett im Supabase SQL-Editor ausführen.
-- Kann gefahrlos mehrfach ausgeführt werden.
-- =====================================================================

-- ---------- Hilfsfunktion: updated_at automatisch setzen -------------
create or replace function public._touch() returns trigger
language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

-- ---------- Tabellen --------------------------------------------------
create table if not exists public.areas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  icon text,
  color text,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.identity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  text text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Jahresziele (parent_id null) und Meilensteine (parent_id = Jahresziel)
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  parent_id uuid references public.goals on delete cascade,
  area_id uuid references public.areas on delete set null,
  year int not null default extract(year from now())::int,
  title text not null,
  outcome text,
  target_date date,
  status text not null default 'aktiv' check (status in ('aktiv','erreicht','archiviert')),
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.quests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  goal_id uuid references public.goals on delete set null,
  area_id uuid references public.areas on delete set null,
  title text not null,
  notes text,
  status text not null default 'aktiv' check (status in ('aktiv','geparkt','erledigt','archiviert')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.recurrences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  area_id uuid references public.areas on delete set null,
  rule jsonb not null,               -- z.B. {"freq":"monthly","day":"last_workday"}
  lead_days int not null default 3,
  template jsonb not null default '{}',
  next_due date,
  active boolean not null default true,
  paused_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null default 'aufgabe' check (kind in ('aufgabe','idee','notiz')),
  title text not null,
  notes text,
  area_id uuid references public.areas on delete set null,
  quest_id uuid references public.quests on delete set null,
  goal_id uuid references public.goals on delete set null,
  recurrence_id uuid references public.recurrences on delete set null,
  due_date date,
  importance smallint not null default 2 check (importance between 1 and 3),
  effort text not null default 'mittel' check (effort in ('kurz','mittel','lang')),
  energy text not null default 'fokus' check (energy in ('leicht','fokus')),
  status text not null default 'offen' check (status in ('offen','erledigt','irgendwann','geloescht','vorschlag')),
  source text not null default 'app',
  external_id text,
  link text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  area_id uuid references public.areas on delete set null,
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean not null default false,
  location text,
  notes text,
  source text not null default 'app',
  external_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.inbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  text text not null,
  source text not null default 'app',
  status text not null default 'neu' check (status in ('neu','verarbeitet','fehler')),
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.parsed_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  inbox_id uuid references public.inbox on delete cascade,
  kind text not null,
  payload jsonb not null default '{}',
  confidence numeric,
  question text,
  target_table text,
  target_id uuid,
  confirmed boolean not null default false,
  confirmed_at timestamptz,
  correction jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.daily_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null,
  main_task_id uuid references public.tasks on delete set null,
  side_task_ids uuid[] not null default '{}',
  reasons jsonb not null default '{}',
  summary text,
  energy text,
  free_minutes int,
  rerolls int not null default 0,
  created_by text not null default 'claude',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, day)
);

create table if not exists public.xp_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  area_id uuid references public.areas on delete set null,
  task_id uuid references public.tasks on delete set null,
  amount int not null,
  reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('tag','woche','monat','rad','quartal','jahr')),
  day date not null,
  "values" jsonb not null default '{}',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Schlüssel für Kurzbefehl/Widget ("geraet") und die Claude-Routine ("agent").
-- Gespeichert wird nur der SHA-256-Hash, nie der Schlüssel selbst.
create table if not exists public.api_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  kind text not null check (kind in ('geraet','agent')),
  token_hash text not null unique,
  revoked boolean not null default false,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Tägliche Routinen (z. B. Morgenroutine, Sport, Inbox leeren) mit Wunschzeit und Dauer
create table if not exists public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  area_id uuid references public.areas on delete set null,
  start_time time,                    -- Wunschzeit, leer = flexibel
  duration_min int not null default 30 check (duration_min between 5 and 600),
  weekdays int[] not null default '{1,2,3,4,5,6,7}',   -- ISO: 1 = Montag … 7 = Sonntag
  notes text,
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Tagesplan: Zeitblöcke eines Tages (Routinen, Aufgaben, Pausen). Termine stehen in events.
create table if not exists public.plan_blocks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  title text not null,
  art text not null default 'sonstiges',      -- routine | aufgabe | pause | fokus | sonstiges
  task_id uuid references public.tasks on delete set null,
  routine_id uuid references public.routines on delete set null,
  area_id uuid references public.areas on delete set null,
  done boolean not null default false,
  source text not null default 'app',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Persönliche Einstellungen (eine Zeile pro Nutzer)
create table if not exists public.settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() unique references auth.users on delete cascade,
  day_start time not null default '07:00',
  day_end time not null default '22:00',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Falls die Tabelle schon aus einer älteren Version existiert: Statusliste aktualisieren
alter table public.tasks drop constraint if exists tasks_status_check;
alter table public.tasks add constraint tasks_status_check
  check (status in ('offen','erledigt','irgendwann','geloescht','vorschlag'));

-- Antworten auf Rückfragen von Claude hängen an der Frage
alter table public.inbox add column if not exists reply_to uuid references public.parsed_items on delete set null;

-- ---------- Indizes ---------------------------------------------------
create unique index if not exists events_external on public.events (user_id, source, external_id) where external_id is not null;
create index if not exists tasks_user_status on public.tasks (user_id, status);
create index if not exists events_user_start on public.events (user_id, starts_at);
create index if not exists inbox_user_status on public.inbox (user_id, status);
create index if not exists xp_user_created on public.xp_events (user_id, created_at);
create index if not exists parsed_user_created on public.parsed_items (user_id, created_at);
create unique index if not exists tasks_external on public.tasks (user_id, source, external_id) where external_id is not null;
create index if not exists plan_user_day on public.plan_blocks (user_id, day);

-- ---------- Trigger + Zeilen-Sicherheit (RLS) für alle Tabellen -------
do $$
declare t text;
begin
  foreach t in array array['areas','identity','goals','quests','recurrences','tasks','events',
                           'inbox','parsed_items','daily_cards','xp_events','reviews','api_tokens',
                           'routines','plan_blocks','settings']
  loop
    execute format('drop trigger if exists touch on public.%I', t);
    execute format('create trigger touch before update on public.%I for each row execute function public._touch()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists own_rows on public.%I', t);
    execute format('create policy own_rows on public.%I for all to authenticated
                    using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- =====================================================================
-- Funktionen für Kurzbefehl, Widget und Claude-Routine
-- Aufruf per POST {SUPABASE_URL}/rest/v1/rpc/<name>, Header "apikey".
-- Jede Funktion prüft den Schlüssel und arbeitet nur mit dessen Daten.
-- =====================================================================

create or replace function public._token_user(p_token text, p_kinds text[])
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid; h text := encode(sha256(convert_to(coalesce(p_token,''), 'UTF8')), 'hex');
begin
  update api_tokens set last_used_at = now()
   where token_hash = h and kind = any(p_kinds) and not revoked
  returning user_id into uid;
  if uid is null then
    raise exception 'Ungueltiger oder widerrufener Schluessel' using errcode = '28000';
  end if;
  return uid;
end $$;

-- Text in eine eigene ID auflösen (ref aus demselben Aufruf oder UUID)
create or replace function public._ref(refs jsonb, v text)
returns uuid language plpgsql immutable as $$
begin
  if v is null or v = '' then return null; end if;
  if refs ? v then return (refs->>v)::uuid; end if;
  return v::uuid;
exception when others then return null;
end $$;

-- Gehört die ID in Tabelle t dem Nutzer? Sonst null.
create or replace function public._own(uid uuid, t text, v uuid)
returns uuid language plpgsql stable security definer set search_path = public as $$
declare ok boolean;
begin
  if v is null then return null; end if;
  execute format('select exists(select 1 from public.%I where id = $1 and user_id = $2)', t) into ok using v, uid;
  return case when ok then v else null end;
end $$;

-- Lebensbereich per ID oder Name finden
create or replace function public._area(uid uuid, d jsonb)
returns uuid language plpgsql stable security definer set search_path = public as $$
declare a uuid;
begin
  begin a := nullif(d->>'area_id','')::uuid; exception when others then a := null; end;
  a := _own(uid, 'areas', a);
  if a is null and coalesce(d->>'area','') <> '' then
    select id into a from areas where user_id = uid
      and (lower(name) = lower(d->>'area') or lower(name) like lower(d->>'area') || '%')
      order by sort limit 1;
  end if;
  return a;
end $$;

-- ---------- Kurzbefehl: Text in die Inbox -----------------------------
create or replace function public.capture(p_token text, p_text text, p_source text default 'kurzbefehl')
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid; t text := btrim(coalesce(p_text, ''));
begin
  uid := _token_user(p_token, array['geraet']);
  if t = '' then return jsonb_build_object('ok', false, 'nachricht', 'Nichts verstanden.'); end if;
  insert into inbox (user_id, text, source) values (uid, left(t, 4000), left(coalesce(p_source, 'kurzbefehl'), 30));
  return jsonb_build_object('ok', true, 'nachricht', 'In der Inbox: ' || left(t, 80));
end $$;

-- ---------- Widget: Tageskarte lesen ----------------------------------
create or replace function public.widget_today(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid; today date := (now() at time zone 'Europe/Berlin')::date; c daily_cards;
begin
  uid := _token_user(p_token, array['geraet']);
  select * into c from daily_cards where user_id = uid and day = today;
  return jsonb_build_object(
    'tag', today,
    'zusammenfassung', c.summary,
    'haupt', (select jsonb_build_object('titel', t.title, 'erledigt', t.status = 'erledigt', 'bereich', a.name, 'farbe', a.color, 'icon', a.icon)
                from tasks t left join areas a on a.id = t.area_id where t.id = c.main_task_id),
    'neben', coalesce((select jsonb_agg(jsonb_build_object('titel', t.title, 'erledigt', t.status = 'erledigt', 'bereich', a.name, 'farbe', a.color, 'icon', a.icon))
                from tasks t left join areas a on a.id = t.area_id where t.id = any(c.side_task_ids)), '[]'),
    'termine', coalesce((select jsonb_agg(jsonb_build_object('titel', e.title, 'zeit',
                  case when e.all_day then null else to_char(e.starts_at at time zone 'Europe/Berlin', 'HH24:MI') end) order by e.starts_at)
                from events e where e.user_id = uid and (e.starts_at at time zone 'Europe/Berlin')::date = today), '[]'),
    'inbox_neu', (select count(*) from inbox where user_id = uid and status = 'neu')
  );
end $$;

-- ---------- Claude-Routine: alles lesen, was zum Planen nötig ist -----
create or replace function public.agent_context(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid; now_b timestamp := now() at time zone 'Europe/Berlin'; today date := (now() at time zone 'Europe/Berlin')::date;
begin
  uid := _token_user(p_token, array['agent']);
  return jsonb_build_object(
    'jetzt', to_char(now_b, 'YYYY-MM-DD"T"HH24:MI'),
    'heute', today,
    'wochentag_iso', extract(isodow from today),
    'bereiche', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', name) order by sort) from areas where user_id = uid), '[]'),
    'ziele', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'parent_id', parent_id, 'area_id', area_id, 'jahr', year,
                 'titel', title, 'ergebnis', outcome, 'zieldatum', target_date, 'status', status) order by year, sort)
               from goals where user_id = uid and status <> 'archiviert'), '[]'),
    'quests', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'goal_id', goal_id, 'area_id', area_id, 'titel', title, 'status', status))
               from quests where user_id = uid and status in ('aktiv','geparkt')), '[]'),
    'offene_aufgaben', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'titel', title, 'notiz', left(notes, 300), 'area_id', area_id,
                 'quest_id', quest_id, 'goal_id', goal_id, 'faellig', due_date, 'wichtigkeit', importance, 'aufwand', effort,
                 'energie', energy, 'quelle', source, 'erstellt', created_at::date) order by due_date nulls last, created_at)
               from tasks where user_id = uid and status = 'offen'), '[]'),
    'vorschlaege_offen', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'titel', title, 'quelle', source, 'external_id', external_id))
               from tasks where user_id = uid and status = 'vorschlag'), '[]'),
    'bekannte_quellen', coalesce((select jsonb_agg(distinct split_part(external_id, '#', 1))
               from tasks where user_id = uid and source = 'gmail' and external_id is not null and created_at > now() - interval '30 days'), '[]'),
    'irgendwann', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'titel', title, 'art', kind, 'area_id', area_id))
               from (select * from tasks where user_id = uid and status = 'irgendwann' order by created_at desc limit 50) x), '[]'),
    'termine', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'titel', title, 'start', to_char(starts_at at time zone 'Europe/Berlin', 'YYYY-MM-DD"T"HH24:MI'),
                 'ganztags', all_day, 'area_id', area_id, 'quelle', source, 'external_id', external_id) order by starts_at)
               from events where user_id = uid and starts_at >= (today - 1)::timestamp at time zone 'Europe/Berlin'
                 and starts_at < (today + 30)::timestamp at time zone 'Europe/Berlin'), '[]'),
    'inbox_neu', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'text', i.text, 'quelle', i.source,
                 'erfasst', to_char(i.created_at at time zone 'Europe/Berlin', 'YYYY-MM-DD"T"HH24:MI'),
                 'antwort_auf', case when p.id is null then null else jsonb_build_object(
                    'frage', p.question, 'art', p.kind, 'vorher', p.payload,
                    'urspruenglicher_text', (select text from inbox o where o.id = p.inbox_id)) end) order by i.created_at)
               from inbox i left join parsed_items p on p.id = i.reply_to
               where i.user_id = uid and i.status = 'neu'), '[]'),
    'korrekturen', coalesce((select jsonb_agg(jsonb_build_object('art', kind, 'vorher', payload, 'korrektur', correction))
               from (select * from parsed_items where user_id = uid and correction is not null order by created_at desc limit 25) x), '[]'),
    'erledigt_7_tage', coalesce((select jsonb_agg(jsonb_build_object('titel', title, 'area_id', area_id, 'am', completed_at::date))
               from tasks where user_id = uid and status = 'erledigt' and completed_at > now() - interval '7 days'), '[]'),
    'xp_30_tage', coalesce((select jsonb_object_agg(coalesce(area_id::text, 'ohne'), s)
               from (select area_id, sum(amount) s from xp_events where user_id = uid and created_at > now() - interval '30 days' group by area_id) x), '{}'),
    'rad', (select "values" from reviews where user_id = uid and kind = 'rad' order by day desc limit 1),
    'letzte_karten', coalesce((select jsonb_agg(jsonb_build_object('tag', day, 'haupt', main_task_id, 'neben', side_task_ids) order by day desc)
               from daily_cards where user_id = uid and day >= today - 7), '[]'),
    'karte_heute_existiert', exists(select 1 from daily_cards where user_id = uid and day = today),
    'routinen', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'titel', title, 'wunschzeit', to_char(start_time, 'HH24:MI'),
                 'minuten', duration_min, 'wochentage', weekdays, 'area_id', area_id) order by start_time nulls last, sort)
               from routines where user_id = uid and active), '[]'),
    'tagesplan_heute', coalesce((select jsonb_agg(jsonb_build_object('start', to_char(starts_at at time zone 'Europe/Berlin', 'HH24:MI'),
                 'ende', to_char(ends_at at time zone 'Europe/Berlin', 'HH24:MI'), 'titel', title, 'art', art, 'task_id', task_id,
                 'erledigt', done) order by starts_at)
               from plan_blocks where user_id = uid and day = today), '[]')
  );
end $$;

-- ---------- Claude-Routine: Ergebnisse zurückschreiben ----------------
-- p_payload = {
--   "items": [ { "ref":"a1", "inbox_id":"<uuid>", "kind":"aufgabe|idee|notiz|termin|ziel|quest|befehl",
--                "confidence":0.9, "question":null, "data":{...} } ],
--   "inbox_done": ["<uuid>", ...],            -- Inbox-Einträge ohne Ergebnis (z. B. leer/Unsinn)
--   "daily_card": { "day":"YYYY-MM-DD", "main":"<uuid|ref>", "side":["<uuid|ref>"],
--                   "reasons": {"<uuid|ref>":"Satz"}, "summary":"Satz" }
-- }
create or replace function public.agent_apply(p_token text, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid; it jsonb; d jsonb; k text; new_id uuid; tgt text; refs jsonb := '{}';
  aid uuid; st text; c jsonb; v_main uuid; v_sides uuid[]; v_reasons jsonb := '{}'; r record;
  n_created int := 0; n_cmd int := 0; errors jsonb := '[]'; tid uuid; act text;
  b jsonb; v_day date; v_s timestamptz; v_e timestamptz; rid uuid; n_plan int := 0;
begin
  uid := _token_user(p_token, array['agent']);

  for it in select value from jsonb_array_elements(coalesce(p_payload->'items', '[]')) loop
    begin
      d := coalesce(it->'data', '{}'); k := it->>'kind'; new_id := null; tgt := null;
      aid := _area(uid, d);

      if k in ('aufgabe','idee','notiz') then
        insert into tasks (user_id, kind, title, notes, area_id, quest_id, goal_id, due_date, importance, effort, energy,
                           status, source, external_id, link)
        values (uid, k, coalesce(nullif(d->>'title',''), 'Ohne Titel'), d->>'notes', aid,
                _own(uid, 'quests', _ref(refs, d->>'quest_id')), _own(uid, 'goals', _ref(refs, d->>'goal_id')),
                nullif(d->>'due_date','')::date,
                coalesce((d->>'importance')::smallint, 2), coalesce(d->>'effort', 'mittel'), coalesce(d->>'energy', 'fokus'),
                case when k = 'aufgabe' then coalesce(d->>'status', 'offen') else 'irgendwann' end,
                coalesce(d->>'source', 'inbox'), d->>'external_id', d->>'link')
        on conflict (user_id, source, external_id) where external_id is not null
        do update set title = excluded.title, due_date = excluded.due_date, link = excluded.link,
                      status = case when tasks.status in ('erledigt','geloescht','offen') then tasks.status else excluded.status end
        returning id into new_id;
        tgt := 'tasks'; n_created := n_created + 1;

      elsif k = 'termin' then
        -- Mit external_id (Google-Kalender-ID) wird ein vorhandener Termin aktualisiert statt doppelt angelegt
        insert into events (user_id, area_id, title, starts_at, ends_at, all_day, location, notes, source, external_id)
        values (uid, aid, coalesce(nullif(d->>'title',''), 'Termin'),
                case when length(d->>'starts_at') = 10 then (d->>'starts_at')::date::timestamp at time zone 'Europe/Berlin'
                     else (d->>'starts_at')::timestamp at time zone 'Europe/Berlin' end,
                case when coalesce(d->>'ends_at','') = '' then null
                     when length(d->>'ends_at') = 10 then (d->>'ends_at')::date::timestamp at time zone 'Europe/Berlin'
                     else (d->>'ends_at')::timestamp at time zone 'Europe/Berlin' end,
                length(d->>'starts_at') = 10, d->>'location', d->>'notes', coalesce(d->>'source', 'inbox'), nullif(d->>'external_id',''))
        on conflict (user_id, source, external_id) where external_id is not null
        do update set title = excluded.title, starts_at = excluded.starts_at, ends_at = excluded.ends_at,
                      all_day = excluded.all_day, location = excluded.location,
                      area_id = coalesce(excluded.area_id, events.area_id)
        returning id into new_id;
        tgt := 'events'; n_created := n_created + 1;

      elsif k = 'termin_entfernt' then
        -- Termin wurde im Kalender gelöscht oder abgesagt
        delete from events where user_id = uid and source = coalesce(d->>'source', 'gcal') and external_id = d->>'external_id';

      elsif k = 'ziel_aendern' then
        -- Bestehendes Ziel oder Meilenstein ändern (z. B. per Sprache "Urlaubsziel ist erreicht")
        update goals set
          title = coalesce(nullif(d->>'title',''), title),
          outcome = case when d ? 'outcome' then d->>'outcome' else outcome end,
          target_date = case when d ? 'target_date' then nullif(d->>'target_date','')::date else target_date end,
          status = coalesce(nullif(d->>'status',''), status),
          year = coalesce((d->>'year')::int, year),
          area_id = coalesce(aid, area_id)
        where id = _own(uid, 'goals', _ref(refs, d->>'goal_id'))
        returning id into new_id;
        if new_id is not null and d->>'status' = 'erreicht' then
          insert into xp_events (user_id, area_id, amount, reason)
          select uid, area_id, case when parent_id is null then 1000 else 150 end, 'Ziel erreicht' from goals where id = new_id;
        end if;
        tgt := 'goals'; n_cmd := n_cmd + 1;

      elsif k = 'quest_aendern' then
        update quests set
          title = coalesce(nullif(d->>'title',''), title),
          notes = case when d ? 'notes' then d->>'notes' else notes end,
          status = coalesce(nullif(d->>'status',''), status),
          goal_id = case when d ? 'goal_id' then _own(uid, 'goals', _ref(refs, d->>'goal_id')) else goal_id end,
          area_id = coalesce(aid, area_id)
        where id = _own(uid, 'quests', _ref(refs, d->>'quest_id'))
        returning id into new_id;
        tgt := 'quests'; n_cmd := n_cmd + 1;

      elsif k = 'inbox' then
        -- Freier Text, den die Routine später einsortiert (z. B. aus dem Claude-Chat)
        insert into inbox (user_id, text, source) values (uid, left(coalesce(d->>'text', ''), 4000), coalesce(d->>'source', 'claude-chat'))
        returning id into new_id;
        tgt := 'inbox'; n_created := n_created + 1;

      elsif k = 'routine' then
        -- Tägliche Routine mit Wunschzeit (start_time "HH:MM", leer = flexibel) und Dauer in Minuten
        insert into routines (user_id, title, area_id, start_time, duration_min, weekdays, notes)
        values (uid, coalesce(nullif(d->>'title',''), 'Routine'), aid, nullif(d->>'start_time','')::time,
                coalesce((d->>'duration_min')::int, 30),
                coalesce((select array_agg(value::int) from jsonb_array_elements_text(d->'weekdays')), '{1,2,3,4,5,6,7}'),
                d->>'notes')
        returning id into new_id;
        tgt := 'routines'; n_created := n_created + 1;

      elsif k = 'routine_aendern' then
        update routines set
          title = coalesce(nullif(d->>'title',''), title),
          start_time = case when d ? 'start_time' then nullif(d->>'start_time','')::time else start_time end,
          duration_min = coalesce((d->>'duration_min')::int, duration_min),
          weekdays = case when jsonb_typeof(d->'weekdays') = 'array' and jsonb_array_length(d->'weekdays') > 0
                          then (select array_agg(value::int) from jsonb_array_elements_text(d->'weekdays')) else weekdays end,
          active = coalesce((d->>'active')::boolean, active),
          area_id = coalesce(aid, area_id)
        where id = _own(uid, 'routines', _ref(refs, d->>'routine_id'))
        returning id into new_id;
        tgt := 'routines'; n_cmd := n_cmd + 1;

      elsif k = 'frage' then
        -- Nur eine Rückfrage an den Nutzer, noch nichts angelegt
        null;

      elsif k = 'ziel' then
        insert into goals (user_id, parent_id, area_id, year, title, outcome, target_date)
        values (uid, _own(uid, 'goals', _ref(refs, d->>'parent_id')), aid,
                coalesce((d->>'year')::int, extract(year from now())::int),
                coalesce(nullif(d->>'title',''), 'Ziel'), d->>'outcome', nullif(d->>'target_date','')::date)
        returning id into new_id;
        tgt := 'goals'; n_created := n_created + 1;

      elsif k = 'quest' then
        insert into quests (user_id, goal_id, area_id, title, notes)
        values (uid, _own(uid, 'goals', _ref(refs, d->>'goal_id')), aid, coalesce(nullif(d->>'title',''), 'Quest'), d->>'notes')
        returning id into new_id;
        tgt := 'quests'; n_created := n_created + 1;

      elsif k = 'befehl' then
        tid := _own(uid, 'tasks', _ref(refs, d->>'task_id')); act := d->>'action';
        if tid is not null then
          if act = 'erledigt' then
            update tasks set status = 'erledigt', completed_at = now() where id = tid and status <> 'erledigt';
            if found then
              insert into xp_events (user_id, area_id, task_id, amount, reason)
              select uid, area_id, id, case effort when 'kurz' then 10 when 'lang' then 40 else 20 end, 'per Sprache erledigt'
              from tasks where id = tid;
            end if;
          elsif act = 'loeschen' then update tasks set status = 'geloescht' where id = tid;
          elsif act = 'parken' then update tasks set status = 'irgendwann' where id = tid;
          elsif act = 'aktivieren' then update tasks set status = 'offen' where id = tid;
          elsif act in ('verschieben','aktualisieren') then
            update tasks set
              due_date = case when d ? 'due_date' then nullif(d->>'due_date','')::date else due_date end,
              title = coalesce(nullif(d->>'title',''), title),
              notes = coalesce(d->>'notes', notes),
              importance = coalesce((d->>'importance')::smallint, importance),
              area_id = coalesce(aid, area_id)
            where id = tid;
          end if;
          new_id := tid; tgt := 'tasks'; n_cmd := n_cmd + 1;
        end if;
      end if;

      if it ? 'ref' and new_id is not null then refs := refs || jsonb_build_object(it->>'ref', new_id); end if;

      if coalesce(it->>'inbox_id','') <> '' then
        insert into parsed_items (user_id, inbox_id, kind, payload, confidence, question, target_table, target_id)
        values (uid, _own(uid, 'inbox', _ref(refs, it->>'inbox_id')), coalesce(k, '?'), d,
                (it->>'confidence')::numeric, it->>'question', tgt, new_id);
      end if;
    exception when others then
      errors := errors || jsonb_build_object('item', it, 'fehler', sqlerrm);
    end;
  end loop;

  -- Verarbeitete Inbox-Einträge abhaken
  update inbox set status = 'verarbeitet', processed_at = now()
   where user_id = uid and status = 'neu' and id in (
     select _ref('{}', value #>> '{}') from jsonb_array_elements(coalesce(p_payload->'inbox_done', '[]'))
     union
     select _ref('{}', value ->> 'inbox_id') from jsonb_array_elements(coalesce(p_payload->'items', '[]')));

  -- Tageskarte
  if p_payload ? 'daily_card' then
    c := p_payload->'daily_card';
    v_main := _own(uid, 'tasks', _ref(refs, c->>'main'));
    v_sides := array(select x from (select _own(uid, 'tasks', _ref(refs, value #>> '{}')) x
                                     from jsonb_array_elements(coalesce(c->'side', '[]'))) s where x is not null);
    for r in select key, value from jsonb_each_text(coalesce(c->'reasons', '{}')) loop
      if _ref(refs, r.key) is not null then
        v_reasons := v_reasons || jsonb_build_object(_ref(refs, r.key)::text, r.value);
      end if;
    end loop;
    insert into daily_cards (user_id, day, main_task_id, side_task_ids, reasons, summary, created_by)
    values (uid, coalesce(nullif(c->>'day','')::date, (now() at time zone 'Europe/Berlin')::date),
            v_main, v_sides, v_reasons, c->>'summary', 'claude')
    on conflict (user_id, day) do update set
      main_task_id = excluded.main_task_id, side_task_ids = excluded.side_task_ids,
      reasons = excluded.reasons, summary = excluded.summary, created_by = 'claude', rerolls = 0;
  end if;

  -- Tagesplan: ersetzt alle noch nicht abgehakten Blöcke des Tages
  -- {"tag":"YYYY-MM-DD","bloecke":[{"start":"HH:MM","ende":"HH:MM","titel":"...","art":"routine|aufgabe|pause|fokus",
  --   "task_id":"<uuid|ref>","routine_id":"<uuid|ref>"}]}
  if jsonb_typeof(p_payload->'tagesplan') = 'object' then
    c := p_payload->'tagesplan';
    v_day := coalesce(nullif(c->>'tag','')::date, (now() at time zone 'Europe/Berlin')::date);
    delete from plan_blocks where user_id = uid and day = v_day and not done;
    for b in select value from jsonb_array_elements(coalesce(c->'bloecke', '[]')) loop
      begin
        v_s := (v_day + (b->>'start')::time) at time zone 'Europe/Berlin';
        v_e := (v_day + (b->>'ende')::time) at time zone 'Europe/Berlin';
        if v_e <= v_s then raise exception 'Ende liegt vor dem Start'; end if;
        tid := _own(uid, 'tasks', _ref(refs, b->>'task_id'));
        rid := _own(uid, 'routines', _ref(refs, b->>'routine_id'));
        insert into plan_blocks (user_id, day, starts_at, ends_at, title, art, task_id, routine_id, area_id, source)
        values (uid, v_day, v_s, v_e, coalesce(nullif(b->>'titel',''), 'Block'),
                coalesce(nullif(b->>'art',''), case when tid is not null then 'aufgabe' when rid is not null then 'routine' else 'sonstiges' end),
                tid, rid,
                coalesce(_area(uid, b), (select area_id from tasks where id = tid), (select area_id from routines where id = rid)),
                coalesce(nullif(c->>'quelle',''), 'claude'));
        n_plan := n_plan + 1;
      exception when others then
        errors := errors || jsonb_build_object('block', b, 'fehler', sqlerrm);
      end;
    end loop;
  end if;

  return jsonb_build_object('ok', true, 'angelegt', n_created, 'befehle', n_cmd, 'plan_bloecke', n_plan, 'refs', refs, 'fehler', errors);
end $$;

-- =====================================================================
-- Sprach-Gespräch per Kurzbefehl ("Claude fragen" hat kein Gedächtnis):
-- chat_start liefert Anweisungen + aktuellen Stand als Text, der Kurzbefehl hängt den
-- Gesprächsverlauf an. chat_speichern nimmt Claudes Schluss-Antwort (JSON) und speichert sie.
-- Schlüssel: ein "Claude-Schlüssel" aus der App (Art agent).
-- =====================================================================
drop function if exists public.chat_start(text);
create or replace function public.chat_start(p_token text, p_modus text default 'frei', p_termine text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid; today date := (now() at time zone 'Europe/Berlin')::date; ctx text; head text; save text; plan text := '';
  rolle text; greet text; st settings; dow int := extract(isodow from (now() at time zone 'Europe/Berlin'))::int;
  card daily_cards;
begin
  uid := _token_user(p_token, array['agent']);

  ctx := 'Heute ist ' || to_char(today, 'DD.MM.YYYY') || ' (ISO-Wochentag ' || dow || '), '
      || to_char(now() at time zone 'Europe/Berlin', 'HH24:MI') || ' Uhr.' || chr(10)
    || chr(10) || 'LEBENSBEREICHE:' || chr(10) || coalesce((select string_agg('- ' || name || ' [' || id || ']', chr(10) order by sort)
         from areas where user_id = uid), '-')
    || chr(10) || chr(10) || 'JAHRESZIELE MIT MEILENSTEINEN:' || chr(10) || coalesce((select string_agg(
         '- ' || g.title || ' (' || g.year || ', ' || g.status || coalesce(', ' || a.name, '') || ') [' || g.id || ']'
         || coalesce((select string_agg(chr(10) || '    - Meilenstein: ' || m.title || ' (' || m.status
              || coalesce(', bis ' || to_char(m.target_date, 'DD.MM.YYYY'), '') || ') [' || m.id || ']', '' order by m.sort, m.created_at)
              from goals m where m.parent_id = g.id and m.status <> 'archiviert'), ''),
         chr(10) order by g.year, g.sort, g.created_at)
         from goals g left join areas a on a.id = g.area_id
         where g.user_id = uid and g.parent_id is null and g.status <> 'archiviert'), '-')
    || chr(10) || chr(10) || 'AKTIVE QUESTS:' || chr(10) || coalesce((select string_agg('- ' || title || ' [' || id || ']', chr(10))
         from quests where user_id = uid and status = 'aktiv'), '-')
    || chr(10) || chr(10) || 'ROUTINEN:' || chr(10) || coalesce((select string_agg('- ' || title || ' ('
         || coalesce('um ' || to_char(start_time, 'HH24:MI'), 'flexibel') || ', ' || duration_min || ' Min., Tage ' || array_to_string(weekdays, ',')
         || case when active then '' else ', pausiert' end || ') [' || id || ']', chr(10) order by start_time nulls last, sort)
         from routines where user_id = uid), '-')
    || chr(10) || chr(10) || 'OFFENE AUFGABEN:' || chr(10) || coalesce((select string_agg('- ' || title
         || ' (' || effort || coalesce(', fällig ' || to_char(due_date, 'DD.MM.'), '') || ', Wichtigkeit ' || importance || ') [' || id || ']',
         chr(10) order by due_date nulls last, importance desc, created_at)
         from (select * from tasks where user_id = uid and status = 'offen' order by due_date nulls last, importance desc, created_at limit 60) t), '-')
    || chr(10) || chr(10) || 'TERMINE NÄCHSTE 14 TAGE:' || chr(10) || coalesce((select string_agg('- ' ||
         to_char(starts_at at time zone 'Europe/Berlin', 'Dy DD.MM. HH24:MI')
         || coalesce('–' || to_char(ends_at at time zone 'Europe/Berlin', 'HH24:MI'), '') || ' ' || title, chr(10) order by starts_at)
         from events where user_id = uid and starts_at >= now() - interval '2 hours'
           and starts_at < (today + 14)::timestamp at time zone 'Europe/Berlin'), '-');

  rolle := 'Du bist meine persönliche Sekretärin und mein Coach für mein Life-RPG, mein Second Brain. '
    || 'Wir sprechen per Sprache miteinander; deine Antwort wird mir vorgelesen. Regeln: '
    || 'Antworte natürlich und kurz, höchstens drei bis vier Sätze, ohne Markdown, ohne Aufzählungszeichen, ohne Emojis. '
    || 'Stelle höchstens eine Frage pro Antwort. Bei Tipps und Coaching sei konkret und praktisch, bezogen auf meine Ziele unten. '
    || 'Fehlt bei einem Termin die Uhrzeit oder das Datum, frag nach. '
    || 'Du speicherst NICHTS selbst und behauptest nie, etwas gespeichert zu haben. ';

  if p_modus = 'tagesplan' then
    select * into st from settings where user_id = uid;
    select * into card from daily_cards where user_id = uid and day = today;
    plan := chr(10) || chr(10) || 'DATEN FÜR DEN TAGESPLAN HEUTE (' || to_char(today, 'DD.MM.YYYY') || '):' || chr(10)
      || 'Mein Tag geht von ' || to_char(coalesce(st.day_start, '07:00'::time), 'HH24:MI') || ' bis ' || to_char(coalesce(st.day_end, '22:00'::time), 'HH24:MI')
      || ' Uhr. Jetzt ist es ' || to_char(now() at time zone 'Europe/Berlin', 'HH24:MI') || ' Uhr.' || chr(10)
      || 'Feste Termine heute (aus der Datenbank):' || chr(10) || coalesce((select string_agg('- '
         || case when all_day then 'ganztägig' else to_char(starts_at at time zone 'Europe/Berlin', 'HH24:MI')
            || '–' || to_char(coalesce(ends_at, starts_at + interval '1 hour') at time zone 'Europe/Berlin', 'HH24:MI') end
         || ' ' || title, chr(10) order by starts_at)
         from events where user_id = uid and (starts_at at time zone 'Europe/Berlin')::date = today), '-') || chr(10)
      || 'Feste Termine heute laut Kalender auf dem Gerät (können sich mit der Liste oben doppeln):' || chr(10)
      || coalesce(nullif(btrim(left(p_termine, 3000)), ''), '-') || chr(10)
      || 'Routinen für heute:' || chr(10) || coalesce((select string_agg('- ' || title || ' ('
         || coalesce('Wunschzeit ' || to_char(start_time, 'HH24:MI'), 'flexibel') || ', ' || duration_min || ' Min.) [' || id || ']',
         chr(10) order by start_time nulls last, sort)
         from routines where user_id = uid and active and dow = any(weekdays)), '-') || chr(10)
      || 'Tageskarte: ' || coalesce('Hauptquest ' || (select title || ' (' || effort || ') [' || id || ']' from tasks where id = card.main_task_id), 'noch keine Hauptquest')
      || coalesce('; Nebenquests ' || (select string_agg(title || ' (' || effort || ') [' || id || ']', ', ') from tasks where id = any(card.side_task_ids)), '') || chr(10)
      || 'Bisheriger Plan für heute:' || chr(10) || coalesce((select string_agg('- ' || to_char(starts_at at time zone 'Europe/Berlin', 'HH24:MI')
         || '–' || to_char(ends_at at time zone 'Europe/Berlin', 'HH24:MI') || ' ' || title || case when done then ' (erledigt)' else '' end,
         chr(10) order by starts_at) from plan_blocks where user_id = uid and day = today), '-');

    head := rolle || 'Heute machen wir zusammen meinen Tagesplan. So gehst du vor: '
      || 'Erzähle ich zuerst, was heute ansteht, berücksichtige das. Dann schlägst du einen Plan vor und liest ihn kompakt vor, '
      || 'nur Uhrzeit und Titel der wichtigsten Blöcke, und fragst, ob er passt. Änderungswünsche setzt du um und nennst nur die Änderung. '
      || 'Planungsregeln: Termine sind fest, kein Block darf sich mit einem Termin oder einem anderen Block überschneiden. '
      || 'Plane nichts vor der aktuellen Uhrzeit und nichts außerhalb meines Tages. Lass zwischen Blöcken 5 bis 10 Minuten Luft. '
      || 'Routinen kommen zu ihrer Wunschzeit; ist die belegt, zur nächsten freien Zeit. '
      || 'Die Hauptquest kommt in die beste Fokuszeit, am liebsten vormittags, danach die Nebenquests, dann Fälliges oder Überfälliges. '
      || 'Dauer von Aufgaben: kurz 15 bis 30 Minuten, mittel 45 bis 60, lang 90 bis 120. Plane eine Mittagspause ein, falls keine Routine das abdeckt. '
      || 'Verplane höchstens etwa drei Viertel der freien Zeit, der Rest ist Puffer. '
      || 'Wenn ich "fertig" sage, nenne kurz Anfang und Ende des Plans und die Zahl der Blöcke und frag: Soll ich das so speichern?'
      || chr(10) || chr(10) || 'MEIN AKTUELLER STAND (IDs in eckigen Klammern nur intern verwenden, nie vorlesen):' || chr(10) || ctx || plan
      || chr(10) || chr(10) || 'BISHERIGES GESPRÄCH:';
    greet := 'Guten Morgen! Steht heute etwas Besonderes an, oder soll ich dir direkt einen Plan vorschlagen?';
  else
    head := rolle
      || 'Wenn ich "fertig" sage, fasse in zwei, drei Sätzen zusammen, was du anlegen oder ändern würdest '
      || '(Aufgaben, Termine, Ziele, Meilensteine, Routinen, Erledigtes), und frag: Soll ich das so speichern? '
      || 'Das Speichern übernimmt danach mein Kurzbefehl.' || chr(10) || chr(10)
      || 'MEIN AKTUELLER STAND (IDs in eckigen Klammern nur intern verwenden, nie vorlesen):' || chr(10) || ctx
      || chr(10) || chr(10) || 'BISHERIGES GESPRÄCH:';
    greet := 'Hallo! Worum geht''s?';
  end if;

  save := 'Ich habe "speichern" gesagt. Antworte jetzt AUSSCHLIESSLICH mit einem einzigen JSON-Objekt, ohne jeden Text davor oder danach. '
    || 'Nimm nur auf, was wir besprochen und dem ich zugestimmt habe.' || chr(10)
    || case when p_modus = 'tagesplan' then
         'Format: {"tagesplan":{"tag":"' || to_char(today, 'YYYY-MM-DD') || '","bloecke":[...]},"items":[...]}' || chr(10)
      || 'Jeder Block: {"start":"HH:MM","ende":"HH:MM","titel":"...","art":"routine|aufgabe|pause|fokus|sonstiges","task_id":"<ID, falls Aufgabe>","routine_id":"<ID, falls Routine>"}' || chr(10)
      || 'Termine sind KEINE Blöcke (sie stehen schon im Kalender). Nimm alle Blöcke des vereinbarten Plans auf, in zeitlicher Reihenfolge.' || chr(10)
      || 'items ist optional, z. B. für neue Aufgaben oder Routinen aus dem Gespräch (Formate unten). Ein Block kann per "task_id":"a1" auf ein neues item mit "ref":"a1" verweisen.' || chr(10)
       else 'Format: {"items":[...]}' || chr(10) end
    || 'Mögliche items:' || chr(10)
    || '{"kind":"aufgabe","data":{"title":"...","area_id":"<ID>","due_date":"YYYY-MM-DD","importance":1-3,"effort":"kurz|mittel|lang","goal_id":"<ID>","quest_id":"<ID>","notes":"..."}}' || chr(10)
    || '{"kind":"ziel","data":{"title":"...","area_id":"<ID>","parent_id":"<ID des Jahresziels für einen Meilenstein>","target_date":"YYYY-MM-DD","year":' || extract(year from today) || '}}' || chr(10)
    || '{"kind":"ziel_aendern","data":{"goal_id":"<ID>","title":"...","outcome":"...","target_date":"YYYY-MM-DD","status":"aktiv|erreicht|archiviert"}} (nur geänderte Felder)' || chr(10)
    || '{"kind":"quest","data":{"title":"...","goal_id":"<ID>","area_id":"<ID>"}}' || chr(10)
    || '{"kind":"idee","data":{"title":"...","notes":"...","area_id":"<ID>"}}' || chr(10)
    || '{"kind":"befehl","data":{"task_id":"<ID>","action":"erledigt|loeschen|verschieben","due_date":"YYYY-MM-DD"}}' || chr(10)
    || '{"kind":"routine","data":{"title":"...","start_time":"HH:MM oder leer für flexibel","duration_min":30,"weekdays":[1,2,3,4,5],"area_id":"<ID>"}} (Wochentage ISO, 1 = Montag)' || chr(10)
    || '{"kind":"routine_aendern","data":{"routine_id":"<ID>","title":"...","start_time":"HH:MM","duration_min":30,"weekdays":[1,2,3],"active":true}} (nur geänderte Felder)' || chr(10)
    || 'Termine NICHT als eigenes item, sondern als {"kind":"inbox","data":{"text":"Termin: <Titel> am YYYY-MM-DD um HH:MM, <Ort>, <privat oder beruflich>"}} – sie werden dann automatisch in den Kalender eingetragen.' || chr(10)
    || 'Ein Meilenstein kann auf ein im selben JSON neu angelegtes Ziel verweisen: dem Ziel "ref":"z1" geben und beim Meilenstein "parent_id":"z1".' || chr(10)
    || 'Gibt es nichts zu speichern: {"items":[]}';

  return jsonb_build_object('prompt', head, 'speicher_anweisung', save, 'begruessung', greet);
end $$;

create or replace function public.chat_speichern(p_token text, p_text text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid; s text; j jsonb; r jsonb; n int; n_plan int; n_err int; parts text; payload jsonb;
begin
  uid := _token_user(p_token, array['agent']);
  s := substring(coalesce(p_text, '') from '\{.*\}');
  begin
    j := s::jsonb;
  exception when others then
    return jsonb_build_object('ok', false, 'nachricht', 'Ich konnte nichts Speicherbares erkennen. Bitte sag nochmal speichern.');
  end;
  n := case when jsonb_typeof(j->'items') = 'array' then jsonb_array_length(j->'items') else 0 end;
  n_plan := case when jsonb_typeof(j->'tagesplan'->'bloecke') = 'array' then jsonb_array_length(j->'tagesplan'->'bloecke') else 0 end;
  if n = 0 and n_plan = 0 then return jsonb_build_object('ok', true, 'nachricht', 'Alles klar, nichts gespeichert.'); end if;
  payload := jsonb_build_object('items', case when n > 0 then j->'items' else '[]'::jsonb end);
  if n_plan > 0 then payload := payload || jsonb_build_object('tagesplan', j->'tagesplan'); end if;
  r := agent_apply(p_token, payload);
  n_err := coalesce(jsonb_array_length(r->'fehler'), 0);
  select string_agg(c || ' ' || l, ', ') into parts from (
    select count(*) c, case
      when x->>'kind' = 'ziel' and coalesce(x->'data'->>'parent_id', '') <> '' then 'Meilenstein'
      when x->>'kind' = 'ziel' then 'Ziel' when x->>'kind' = 'ziel_aendern' then 'Zieländerung'
      when x->>'kind' = 'aufgabe' then 'Aufgabe' when x->>'kind' = 'inbox' then 'Termin/Eintrag für die Routine'
      when x->>'kind' = 'befehl' then 'Änderung' when x->>'kind' = 'quest' then 'Quest'
      when x->>'kind' = 'routine' then 'Routine' when x->>'kind' = 'routine_aendern' then 'Routinenänderung'
      else x->>'kind' end l
    from jsonb_array_elements(case when n > 0 then j->'items' else '[]'::jsonb end) x group by 2) t;
  if n_plan > 0 then
    parts := concat_ws(', ', 'Tagesplan mit ' || coalesce((r->>'plan_bloecke')::int, 0) || ' Blöcken', parts);
  end if;
  return jsonb_build_object('ok', n_err = 0,
    'nachricht', 'Gespeichert: ' || coalesce(parts, n || ' Einträge') || '.'
      || case when n_err > 0 then ' ' || n_err || ' Eintrag konnte nicht gespeichert werden.' else '' end,
    'ergebnis', r);
end $$;

-- ---------- Kurzbefehl "Tagesplan in Kalender": Blöcke eines Tages lesen ----------
create or replace function public.plan_kalender(p_token text, p_tag date default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid; d date := coalesce(p_tag, (now() at time zone 'Europe/Berlin')::date);
begin
  uid := _token_user(p_token, array['geraet','agent']);
  return jsonb_build_object(
    'tag', d,
    'anzahl', (select count(*) from plan_blocks where user_id = uid and day = d),
    'bloecke', coalesce((select jsonb_agg(jsonb_build_object(
        'titel', title,
        'start', to_char(starts_at at time zone 'Europe/Berlin', 'DD.MM.YYYY HH24:MI'),
        'ende', to_char(ends_at at time zone 'Europe/Berlin', 'DD.MM.YYYY HH24:MI'),
        'start_iso', to_char(starts_at at time zone 'Europe/Berlin', 'YYYY-MM-DD"T"HH24:MI:SS'),
        'ende_iso', to_char(ends_at at time zone 'Europe/Berlin', 'YYYY-MM-DD"T"HH24:MI:SS'),
        'art', art, 'erledigt', done, 'notiz', 'Life-RPG Tagesplan') order by starts_at)
      from plan_blocks where user_id = uid and day = d), '[]'));
end $$;

-- Interne Hilfsfunktionen nicht von außen aufrufbar machen
revoke execute on function public._token_user(text, text[]) from public, anon, authenticated;
revoke execute on function public._own(uuid, text, uuid) from public, anon, authenticated;
revoke execute on function public._area(uuid, jsonb) from public, anon, authenticated;

-- Öffentliche Funktionen (schützen sich selbst über den Schlüssel)
grant execute on function public.capture(text, text, text) to anon, authenticated;
grant execute on function public.widget_today(text) to anon, authenticated;
grant execute on function public.agent_context(text) to anon, authenticated;
grant execute on function public.agent_apply(text, jsonb) to anon, authenticated;
grant execute on function public.chat_start(text, text, text) to anon, authenticated;
grant execute on function public.plan_kalender(text, date) to anon, authenticated;
grant execute on function public.chat_speichern(text, text) to anon, authenticated;
