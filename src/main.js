import { render } from 'preact';
import { useState } from 'preact/hooks';
import { html } from './ui/common.js';
import { useStore, boot, setTab, openSheet, saveConfig, startDemo, signIn, state } from './store.js';
import { Today } from './ui/today.js';
import { Inbox } from './ui/inbox.js';
import { Tasks } from './ui/tasks.js';
import { Goals } from './ui/goals.js';
import { Me } from './ui/me.js';
import { Sheet } from './ui/sheets.js';
import { startListening } from './speech.js';

const TABS = [
  ['heute', 'Heute', 'M12 3v2m0 14v2M5 12H3m18 0h-2M6.3 6.3 4.9 4.9m14.2 14.2-1.4-1.4M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z'],
  ['inbox', 'Inbox', 'M4 13h4l1.5 3h5L16 13h4M5 5h14l1 8v6H4v-6l1-8Z'],
  ['aufgaben', 'Aufgaben', 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2'],
  ['ziele', 'Ziele', 'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18Zm0-4a5 5 0 1 1 0-10 5 5 0 0 1 0 10Zm0-4a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z'],
  ['ich', 'Ich', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0'],
];
const PAGES = { heute: Today, inbox: Inbox, aufgaben: Tasks, ziele: Goals, ich: Me };

function Setup() {
  const [url, setUrl] = useState('');
  const [key, setKey] = useState('');
  return html`<div class="auth">
    <div class="auth-logo">⚔️</div>
    <h1>Life-RPG</h1>
    <p class="muted">Verbinde deine Supabase-Datenbank – oder probier die App erst im Demo-Modus aus.</p>
    <label class="field"><span>Supabase-Adresse</span><input value=${url} onInput=${e => setUrl(e.target.value)} placeholder="https://xxxx.supabase.co" autocapitalize="off" /></label>
    <label class="field"><span>Publishable / anon key</span><input value=${key} onInput=${e => setKey(e.target.value)} placeholder="sb_publishable_…" autocapitalize="off" /></label>
    <button class="btn wide" disabled=${!url || !key} onClick=${() => saveConfig(url, key)}>Verbinden</button>
    <button class="btn ghost wide" onClick=${startDemo}>Demo ausprobieren</button>
  </div>`;
}

function Login() {
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  return html`<form class="auth" onSubmit=${e => { e.preventDefault(); signIn(email, pw); }}>
    <div class="auth-logo">⚔️</div>
    <h1>Willkommen zurück</h1>
    <label class="field"><span>E-Mail</span><input type="email" autocomplete="username" value=${email} onInput=${e => setEmail(e.target.value)} /></label>
    <label class="field"><span>Passwort</span><input type="password" autocomplete="current-password" value=${pw} onInput=${e => setPw(e.target.value)} /></label>
    <button class="btn wide" type="submit" disabled=${state.busy}>${state.busy ? 'Moment …' : 'Anmelden'}</button>
    <button class="btn ghost wide" type="button" onClick=${() => { localStorage.removeItem('lrpg-config'); location.reload(); }}>Andere Datenbank</button>
  </form>`;
}

function TabBar({ tab }) {
  const waiting = state.data.parsed.filter(p => !p.confirmed && new Date(p.created_at) > Date.now() - 48 * 3600e3).length
    + state.data.tasks.filter(t => t.status === 'vorschlag').length;
  return html`<nav class="tabbar">
    ${TABS.map(([id, label, d]) => html`<button class=${tab === id ? 'on' : ''} onClick=${() => setTab(id)}>
      <svg viewBox="0 0 24 24"><path d=${d} /></svg>
      <span>${label}</span>
      ${id === 'inbox' && waiting > 0 && html`<i class="badge">${waiting}</i>`}
    </button>`)}
  </nav>`;
}

function App() {
  const s = useStore();
  if (s.phase === 'boot') return html`<div class="boot">Life-RPG lädt …</div>`;
  const toastEl = s.toast && html`<div class=${`toast ${s.toast.kind}`}>${s.toast.text}</div>`;
  if (s.phase === 'setup') return html`<${Setup} />${toastEl}`;
  if (s.phase === 'login') return html`<${Login} />${toastEl}`;
  const Page = PAGES[s.tab];
  return html`<div class="shell">
    ${s.backend?.kind === 'demo' && html`<div class="demo-banner">Demo-Modus · Daten nur in diesem Browser</div>`}
    <main><${Page} /></main>
    <button class="fab" aria-label="Reinlabern" onClick=${() => { startListening(''); openSheet('capture', { voice: true }); }}>
      <svg viewBox="0 0 24 24"><path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm6-3a6 6 0 0 1-12 0m6 6v3" /></svg>
    </button>
    <${TabBar} tab=${s.tab} />
    <${Sheet} />
    ${toastEl}
  </div>`;
}

// Link-Abkürzungen: ?tab=inbox, ?capture=1 (z. B. für einen Home-Bildschirm-Link)
const params = new URLSearchParams(location.search);
if (params.get('tab')) state.tab = params.get('tab');

render(html`<${App} />`, document.getElementById('app'));
boot().then(() => { if (params.get('capture')) openSheet('capture'); });
