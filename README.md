# Life-RPG

Ein persönliches, spielerisches Organisationssystem: Gedanken per Sprache in die Inbox,
Claude sortiert sie ein und stellt jeden Morgen eine Tageskarte mit einer Haupt- und zwei Nebenquests zusammen.

- **App:** installierbare Web-App (Preact, keine Build-Schritte), läuft auf iPhone, iPad und PC
- **Daten:** Supabase (Postgres mit Zeilen-Sicherheit)
- **Erfassen:** Kurzbefehl-Widget mit Diktat, oder direkt in der App
- **Gehirn:** geplante Claude-Routine, siehe [`routine/ROUTINE.md`](routine/ROUTINE.md)

Einrichtung: [`SETUP.md`](SETUP.md). Ohne Datenbank ausprobieren: App öffnen → **Demo ausprobieren**.

Lokal starten: `python -m http.server 8765` im Projektordner, dann `http://localhost:8765`.
