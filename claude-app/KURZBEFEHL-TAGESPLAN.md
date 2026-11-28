# Tagesplan mit der Sekretärin – und ab in den Kalender

Morgens: **„Hey Siri, Tagesplan“** → die Sekretärin kennt deine Termine, Routinen, Hauptquest und Fälliges,
schlägt einen Plan mit Uhrzeiten vor, du sagst was nicht passt, dann **„fertig“** → **„speichern“**.
Der Plan steht danach in der App (Heute → Tagesplan) und als Blöcke in deinem Kalender.

Zwei Kurzbefehle:
- **Tagesplan in Kalender** – schreibt den gespeicherten Plan in den Kalender (iPhone und iPad, ohne Claude).
- **Tagesplan** – das Gespräch mit der Sekretärin (iPad, braucht „Claude fragen“ ab iOS 18). Ruft am Ende den ersten auf.

Ohne Sprache geht es auch: in der App **Heute → ⚡ Automatisch planen**, danach **📅 In Kalender**.

---

## 0. Einmalig: eigener Kalender „Life-RPG Tagesplan“

Damit die Planblöcke deine Kollegen nicht sehen und dich nicht als „beschäftigt“ blockieren, kommen sie in einen
eigenen Kalender.

1. Am PC [calendar.google.com](https://calendar.google.com) → links bei **Weitere Kalender** auf **+** →
   **Neuen Kalender erstellen** → Name **Life-RPG Tagesplan** → Erstellen. Nicht freigeben.
2. Auf iPad und iPhone erscheint er nach ein paar Minuten in der Kalender-App (unten **Kalender** → Haken setzen).
   Falls nicht: Einstellungen → Kalender → Accounts → dein Google-Konto → Kalender an.

## 1. Kurzbefehl „Tagesplan in Kalender“

Brauchst du: den **Geräte-Schlüssel** (wie beim Kurzbefehl „Second Brain“).

1. **Inhalte von URL abrufen**
   URL `https://uwtvfytijxqwxexktclb.supabase.co/rest/v1/rpc/plan_kalender` · Methode **POST** ·
   Header `apikey` = Publishable key · Anforderungstext **JSON**: `p_token` (Text) = Geräte-Schlüssel
2. **Wörterbuchwert abrufen**: Wert für `bloecke` in *Inhalte von URL*
3. **Variable festlegen**: `Bloecke` = *Wörterbuchwert*
4. **Kalenderereignisse suchen**: Filter hinzufügen → **Kalender** ist **Life-RPG Tagesplan** · zweiter Filter
   **Startdatum** ist **heute**
5. **Wenn** *Kalenderereignisse* **hat beliebigen Wert**
   1. **Ereignisse entfernen**: *Kalenderereignisse* (alte Planblöcke von heute; iOS fragt einmal nach)
6. **Ende Wenn**
7. **Wiederholen mit jedem Objekt in** *Bloecke*
   1. **Wörterbuchwert abrufen**: `titel` in *Wiederholungsobjekt* → Ergebnis antippen, **umbenennen** in `Titel`
   2. **Wörterbuchwert abrufen**: `start` in *Wiederholungsobjekt* → umbenennen in `Start`
   3. **Wörterbuchwert abrufen**: `ende` in *Wiederholungsobjekt* → umbenennen in `Ende`
   4. **Neues Ereignis hinzufügen**: Titel *Titel* · Kalender **Life-RPG Tagesplan** · Start *Start* · Ende *Ende* ·
      Notizen `Life-RPG Tagesplan` · Hinweis nach Wunsch (z. B. „Zum Zeitpunkt“)
8. **Ende Wiederholen**
9. **Benachrichtigung zeigen**: `Tagesplan ist im Kalender.`

Name: **Tagesplan in Kalender** (genau so – die App ruft ihn über den Knopf „📅 In Kalender“ auf).

## 2. Kurzbefehl „Tagesplan“ (Gespräch mit der Sekretärin)

Am schnellsten aus dem fertigen Kurzbefehl **Sekretärin**: lange drücken → **Duplizieren** → umbenennen in
**Tagesplan**. Dann diese Änderungen:

**Ganz oben einfügen** (vor dem ersten „Inhalte von URL abrufen“) – damit die Sekretärin auch die Termine aus
allen Kalendern auf dem iPad kennt:
1. **Kalenderereignisse suchen**: Filter **Startdatum** ist **heute** · Filter **Kalender** ist nicht
   **Life-RPG Tagesplan** · Sortieren nach **Startdatum**, **Älteste zuerst**
2. **Wiederholen mit jedem Objekt in** *Kalenderereignisse*
   1. **Text**: *Wiederholungsobjekt → Startdatum* `–` *Wiederholungsobjekt → Enddatum* ` ` *Wiederholungsobjekt → Titel*
      (bei beiden Datumsvariablen antippen: **Datumsformat: Ohne**, **Uhrzeitformat: Kurz**)
3. **Ende Wiederholen**
4. **Text kombinieren**: *Wiederholungsergebnisse* mit **Neue Zeile**
5. **Variable festlegen**: `Termine` = *Kombinierter Text*

**Im ersten „Inhalte von URL abrufen“ (chat_start)** zwei JSON-Felder ergänzen:
- `p_modus` (Text) = `tagesplan`
- `p_termine` (Text) = Variable *Termine*

**Begrüßung** („Text sprechen“ in Schritt 6): ersetzen durch
`Guten Morgen! Steht heute etwas Besonderes an, oder soll ich dir direkt einen Plan vorschlagen?`

**Im Zweig „speichern“** direkt vor **Kurzbefehl stoppen** einfügen:
**Kurzbefehl ausführen**: *Tagesplan in Kalender*

Fertig. Neben die App auf den Home-Bildschirm legen oder per Siri: „Hey Siri, Tagesplan“.

## So redest du mit ihr

- „Schlag mir einfach einen Plan vor.“ · „Heute Nachmittag kommt noch der Handwerker, 14 bis 16 Uhr.“
- „Sport lieber abends.“ · „Die Abrechnung passt heute nicht, nimm was Kürzeres.“
- „Ab jetzt jeden Werktag um 8 Uhr 15 Minuten Inbox leeren.“ → wird als Routine gespeichert.
- „fertig“ → sie fasst zusammen → „speichern“.

## Tipps

- Routinen (Morgenroutine, Sport, Inbox leeren …) legst du in der App unter **Ich → Routinen & Tagesplan** an,
  mit Wunschzeit, Dauer und Wochentagen. Dort auch: wann dein Tag beginnt und endet.
- Nochmal planen geht jederzeit: Kurzbefehl erneut starten. Abgehakte Blöcke bleiben, der Rest wird ersetzt,
  und im Kalender werden die alten Blöcke von heute vorher entfernt.
- Landen Blöcke zur falschen Zeit im Kalender: im Kurzbefehl „Tagesplan in Kalender“ statt `start`/`ende`
  die Felder `start_iso`/`ende_iso` nehmen.
- Abhaken in der App: Aufgabe erledigt = XP wie gewohnt, Routine erledigt = +10 XP.
