// Trage hier die Werte aus Supabase ein (Project Settings -> API).
// Beide Werte dürfen öffentlich sein: Die Daten schützt die Zeilen-Sicherheit (RLS)
// in der Datenbank, nicht dieser Schlüssel.
export const SUPABASE_URL = 'https://uwtvfytijxqwxexktclb.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_GPXPbKvdEoTf-kw-1eEU3g_yr_aBEOv';

// Wann die Claude-Routine läuft (nur zur Anzeige in der App).
export const ROUTINE_TIMES = ['06:30', '12:30', '18:30'];

// Name deines Kurzbefehls zum Diktieren (Ausweichweg im Reinlabern-Fenster auf iPhone/iPad).
export const SHORTCUT_NAME = 'Second Brain';

// Kurzbefehle für den Tagesplan (Namen genau so in der Kurzbefehle-App anlegen)
export const PLAN_SHORTCUT = 'Tagesplan';
export const CALENDAR_SHORTCUT = 'Tagesplan in Kalender';
