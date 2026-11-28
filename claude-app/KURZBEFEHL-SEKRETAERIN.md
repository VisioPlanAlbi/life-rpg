# Kurzbefehl „Sekretärin“ – Sprechen mit Claude, am Ende speichern

Du redest, Claude antwortet per Sprache, ihr redet hin und her. Sagst du **„fertig“**, fasst Claude zusammen
und fragt, ob gespeichert werden soll. Sagst du **„speichern“**, landet alles in der Life-RPG-App.
**„Abbrechen“** beendet ohne Speichern. Läuft über dein Claude-Abo (Aktion „Claude fragen“, ab iOS 18).

**Vorher:** In der Life-RPG-App **Ich → 🤖 Claude-Schlüssel → Name „Kurzbefehl-Chat“ → Erzeugen** und kopieren.

Adresse und Key, die du zweimal brauchst:
- Start: `https://uwtvfytijxqwxexktclb.supabase.co/rest/v1/rpc/chat_start`
- Speichern: `https://uwtvfytijxqwxexktclb.supabase.co/rest/v1/rpc/chat_speichern`
- Header `apikey` = dein Publishable key (wie beim Kurzbefehl „Second Brain“)

## Aufbau (neuer Kurzbefehl „Sekretärin“)

**A. Vorbereitung**
1. **Inhalte von URL abrufen** → URL *Start* · Methode **POST** · Header `apikey` · Anforderungstext **JSON**:
   `p_token` (Text) = dein Kurzbefehl-Chat-Schlüssel
2. **Wörterbuchwert abrufen**: Wert für `prompt` in *Inhalte von URL*
3. **Variable festlegen**: Name `Verlauf` = *Wörterbuchwert*
4. **Wörterbuchwert abrufen**: Wert für `speicher_anweisung` in *Inhalte von URL*
5. **Variable festlegen**: Name `Speicherauftrag` = *Wörterbuchwert*
6. **Text sprechen**: „Hallo! Worum geht's?“

**B. Gesprächsschleife**
7. **Wiederholen**: 40 Mal. Alles Folgende kommt **in** die Schleife:
8. **Text diktieren** (Deutsch, Hören stoppen: *Nach einer Pause*)
9. **Wenn** *Diktierter Text* **enthält** `speichern`
   1. **Text**: *Verlauf* · neue Zeile · *Speicherauftrag*
   2. **Claude fragen**: *Text* · „Beim Ausführen anzeigen“ **aus**
   3. **Inhalte von URL abrufen** → URL *Speichern* · POST · Header `apikey` · JSON:
      `p_token` = Kurzbefehl-Chat-Schlüssel, `p_text` = Ausgabe von *Claude fragen*
   4. **Wörterbuchwert abrufen**: `nachricht` in *Inhalte von URL*
   5. **Text sprechen**: *Wörterbuchwert*
   6. **Kurzbefehl stoppen**
10. **Sonst**
    1. **Wenn** *Diktierter Text* **enthält** `abbrechen`
       1. **Text sprechen**: „Okay, nichts gespeichert.“
       2. **Kurzbefehl stoppen**
    2. **Ende Wenn**
    3. **Text**: *Verlauf* · neue Zeile · `Ich: ` *Diktierter Text*
    4. **Variable festlegen**: `Verlauf` = *Text*
    5. **Claude fragen**: *Verlauf* · „Beim Ausführen anzeigen“ **aus**
    6. **Text sprechen**: Ausgabe von *Claude fragen*
    7. **Text**: *Verlauf* · neue Zeile · `Du: ` Ausgabe von *Claude fragen*
    8. **Variable festlegen**: `Verlauf` = *Text*
11. **Ende Wenn**
12. *(Ende Wiederholen)*

Zum Schluss: Name **Sekretärin**, Symbol wählen, per **Teilen → Zum Home-Bildschirm** neben die App legen.
Per Siri: „Hey Siri, Sekretärin“.

## Tipps
- Blaue Felder sind Variablen (über die Leiste über der Tastatur einfügen), alles andere ist getippter Text.
- Antwortet Claude zu lang oder mit Sternchen: die Anweisung dafür steckt in der Datenbank (`chat_start`) und lässt sich dort anpassen.
- Ein Gespräch kann beliebig lang sein; der Verlauf wird bei jeder Frage komplett mitgeschickt.
