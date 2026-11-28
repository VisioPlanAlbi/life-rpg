// Trage hier die Werte aus Supabase ein (Project Settings -> API).
// Beide Werte dürfen öffentlich sein: Die Daten schützt die Zeilen-Sicherheit (RLS)
// in der Datenbank, nicht dieser Schlüssel.
export const SUPABASE_URL = '';      // z. B. 'https://abcdefgh.supabase.co'
export const SUPABASE_KEY = '';      // "Publishable key" (sb_publishable_...) oder "anon"-Key

// Wann die Claude-Routine läuft (nur zur Anzeige in der App).
export const ROUTINE_TIMES = ['06:30', '12:00', '18:00'];
