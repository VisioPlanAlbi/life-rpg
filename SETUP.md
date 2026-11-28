# Life-RPG einrichten

Einmalig etwa 30 Minuten. Danach läuft alles von selbst.

## 1. Datenbank (Supabase)

1. Im Supabase-Projekt links **SQL Editor** → **New query**.
2. Den kompletten Inhalt von [`supabase/schema.sql`](supabase/schema.sql) einfügen → **Run**. Erwartet: „Success. No rows returned“.
3. **Authentication → Users → Add user → Create new user**: deine E-Mail und ein Passwort, Haken bei **Auto Confirm User**.
4. **Authentication → Sign In / Providers**: **Allow new users to sign up** ausschalten. So kann sich niemand sonst registrieren.
5. **Project Settings → API Keys**: die **Project URL** und den **Publishable key** (`sb_publishable_…`) kopieren.
   Beide sind öffentlich unbedenklich. Den *Secret key* nie weitergeben.
6. Beide Werte in [`src/config.js`](src/config.js) eintragen.

## 2. Hosting (GitHub Pages)

1. Auf github.com ein **neues, öffentliches** Repository `life-rpg` anlegen (leer, ohne README).
2. Code hochladen (`git push`).
3. Im Repo **Settings → Pages**: Source **Deploy from a branch**, Branch **main**, Ordner **/ (root)** → Save.
4. Nach etwa 1 Minute ist die App unter `https://<github-name>.github.io/life-rpg/` erreichbar.

## 3. Auf iPhone und iPad installieren

1. Die Adresse in **Safari** öffnen (nicht Chrome).
2. **Teilen** (Quadrat mit Pfeil) → **Zum Home-Bildschirm** → Hinzufügen.
3. Life-RPG vom Home-Bildschirm starten und anmelden.
   Wichtig: Die installierte App hat ihren eigenen Speicher – also dort anmelden, nicht in Safari.

**Am PC:** Adresse in Edge oder Chrome öffnen → Menü → **Apps → Diese Website als App installieren**.
Für den Start beim Hochfahren: in Edge unter `edge://apps` bei Life-RPG **Bei Anmeldung starten** aktivieren.

## 4. Kurzbefehl „Reinlabern“ (iPhone/iPad)

Zuerst in der App: **Ich → 📱 Geräte-Schlüssel → Erzeugen** und den Schlüssel kopieren.

In der App **Kurzbefehle** → **+**:

1. Aktion **Text diktieren** – Sprache *Deutsch*, „Hören beenden“: *Nach Pause*.
2. Aktion **Inhalte von URL abrufen**
   - URL: `https://<projekt>.supabase.co/rest/v1/rpc/capture`
   - **Methode:** POST
   - **Header:** `apikey` = dein Publishable key
   - **Anforderungstext:** JSON
     - `p_token` (Text) = dein Geräte-Schlüssel
     - `p_text` (Text) = Variable **Diktierter Text**
3. Aktion **Wörterbuchwert abrufen**: Wert für Schlüssel `nachricht` in *Inhalte von URL*.
4. Aktion **Mitteilung anzeigen**: *Wörterbuchwert*.
5. Oben den Namen **Reinlabern** vergeben und ein Symbol wählen.

**Als Widget:** Home-Bildschirm lange drücken → **+** → **Kurzbefehle** → Widget wählen → *Reinlabern*.
**Per Siri:** „Hey Siri, Reinlabern“.

Test: Kurzbefehl starten, etwas sagen → Mitteilung „In der Inbox: …“ → in der App unter **Inbox** sichtbar.

## 5. Claude-Routine

In der App: **Ich → 🤖 Claude-Schlüssel → Erzeugen**. Den Schlüssel nur an Claude geben – Claude legt ihn
in `~/.life-rpg/agent.json` auf deinem PC ab (nicht im Repo) und richtet die geplanten Läufe um
06:30, 12:00 und 18:00 Uhr ein. Die Anweisungen der Routine stehen in [`routine/ROUTINE.md`](routine/ROUTINE.md).

## Updates

Nach Änderungen am Code: in `sw.js` die `VERSION` erhöhen, committen, pushen.
Die App holt sich die neue Version beim nächsten Start.
