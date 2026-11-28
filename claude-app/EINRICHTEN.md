# Live-Chat mit Claude einrichten

Damit sprichst du im Sprachmodus der Claude-App mit deinem Second Brain – mit Claudes echter Stimme, ohne Siri.
Claude fragt direkt nach, trägt Termine ein, legt Aufgaben, Ziele, Meilensteine und Routinen an und plant mit dir
den Tag. Einmalig etwa 15 Minuten. Kostet nichts extra (läuft über dein Claude-Abo und Supabase gratis).

## 1. Datenbank

Ist schon aktuell (zuletzt beim Tagesplan ausgeführt). Nur nach künftigen Updates erneut ausführen.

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
Beispiele: „Lass uns meinen Tag planen.“ · „Am 10. Dezember Friseur.“ · „Was steht heute an?“ · „Das Urlaubsziel ist erreicht.“ ·
„Zerleg mein Hund-Ziel in Meilensteine.“ · „Wunsch für die App: Ich will eine Wochenansicht.“

## 7. Schnell starten

- Kurzbefehl „Claude Sprachmodus“: in der Kurzbefehle-App nach **Claude** suchen. Gibt es eine Aktion zum Starten
  des Sprachmodus oder eines neuen Chats, die nehmen; sonst **App öffnen → Claude**. Auf den Home-Bildschirm legen.
- Noch weniger Tippen: den Text aus `PROJEKT-ANWEISUNGEN.md` (gekürzt) statt ins Projekt in
  **Einstellungen → Profil → Persönliche Präferenzen** eintragen und den Life-RPG-Connector immer aktiv lassen.
  Dann kennt jeder neue Chat dein Second Brain – auch ohne erst das Projekt zu öffnen.
