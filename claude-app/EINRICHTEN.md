# Live-Chat mit Claude einrichten

Damit sprichst du in der Claude-App mit deinem Second Brain: Claude fragt direkt nach,
trägt Termine in den Kalender ein und legt Aufgaben, Ideen und Ziele an. Einmalig etwa 15 Minuten.

## 1. Datenbank aktualisieren

[`supabase/schema.sql`](../supabase/schema.sql) erneut komplett im Supabase **SQL Editor** ausführen
(„Run and enable RLS“). Deine Daten bleiben erhalten.

## 2. Anbindung in Supabase starten (Edge Function)

1. Im Supabase-Projekt links **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Name: `life-rpg` (genau so).
3. Den kompletten Inhalt von [`supabase/functions/life-rpg/index.ts`](../supabase/functions/life-rpg/index.ts)
   einfügen (den vorhandenen Beispielcode ersetzen) → **Deploy function**.
4. Danach in der Funktion **Details / Settings**: **Verify JWT with legacy secret** (bzw. „Enforce JWT verification“)
   **ausschalten** → Speichern. Sonst kann Claude die Anbindung nicht erreichen.

## 3. Eigenen Schlüssel für den Chat erzeugen

In der Life-RPG-App: **Ich → 🤖 Claude-Schlüssel → Name „Claude-Chat“ → Erzeugen** und kopieren.
Die Adresse für Claude ist dann:

```
https://uwtvfytijxqwxexktclb.supabase.co/functions/v1/life-rpg/<DEIN-CLAUDE-CHAT-SCHLÜSSEL>
```

Die Adresse enthält den Schlüssel – also wie ein Passwort behandeln. Widerrufen geht jederzeit in der App.

## 4. Anbindung in Claude hinzufügen

Auf claude.ai (am besten am PC): **Einstellungen → Connectors → Add custom connector**
- Name: `Life-RPG`
- URL: die Adresse aus Schritt 3
- Hinzufügen und verbinden.

Im Team-Konto dürfen das meist nur Owner/Admins (unter *Organisationseinstellungen → Connectors*).
Danach erscheint „Life-RPG“ bei jedem Mitglied unter Connectors, verbunden wird pro Person.

## 5. Projekt „Second Brain“ anlegen

1. Auf claude.ai **Projekte → Neues Projekt** → Name „Second Brain“.
2. Bei **Anweisungen** den Text aus [`PROJEKT-ANWEISUNGEN.md`](PROJEKT-ANWEISUNGEN.md) einfügen.
3. In einem Chat im Projekt über das **+ / Werkzeuge**-Menü **Life-RPG**, **Google Calendar** und ggf. **Gmail** aktivieren.

## 6. Benutzen

Claude-App auf iPad/iPhone → Projekt **Second Brain** → neuer Chat → **Sprachmodus** (Wellen-Symbol) → reden.
Beispiele: „Am 10. Dezember Friseur.“ · „Was steht heute an?“ · „Das Urlaubsziel ist erreicht.“ ·
„Zerleg mein Hund-Ziel in Meilensteine.“ · „Wunsch für die App: Ich will eine Wochenansicht.“
