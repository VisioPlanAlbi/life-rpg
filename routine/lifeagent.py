#!/usr/bin/env python3
"""Kleines Werkzeug für die Claude-Routine: Kontext lesen und Ergebnisse schreiben.

  python lifeagent.py context            -> gibt den aktuellen Stand als JSON aus
  python lifeagent.py apply <datei.json>  -> schreibt Einsortierungen / Tageskarte
  python lifeagent.py apply -             -> dasselbe, JSON von stdin

Zugangsdaten (eine der beiden Varianten):
  - Umgebungsvariablen LRPG_URL, LRPG_KEY, LRPG_TOKEN
  - Datei ~/.life-rpg/agent.json mit {"url": "...", "key": "...", "token": "..."}
Nur Python-Standardbibliothek, keine Installation nötig.
"""
import json, os, sys, pathlib, urllib.request, urllib.error


def creds():
    c = {}
    f = pathlib.Path.home() / '.life-rpg' / 'agent.json'
    if f.exists():
        c = json.loads(f.read_text(encoding='utf-8'))
    url = os.environ.get('LRPG_URL') or c.get('url')
    key = os.environ.get('LRPG_KEY') or c.get('key')
    token = os.environ.get('LRPG_TOKEN') or c.get('token')
    if not (url and key and token):
        sys.exit('Zugangsdaten fehlen: LRPG_URL, LRPG_KEY, LRPG_TOKEN oder ~/.life-rpg/agent.json')
    return url.rstrip('/'), key, token


def rpc(name, body):
    url, key, token = creds()
    headers = {'apikey': key, 'Content-Type': 'application/json'}
    if key.startswith('eyJ'):  # alter anon-Key (JWT) braucht zusätzlich Authorization
        headers['Authorization'] = 'Bearer ' + key
    req = urllib.request.Request(f'{url}/rest/v1/rpc/{name}', data=json.dumps({'p_token': token, **body}).encode(),
                                 headers=headers, method='POST')
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read().decode() or 'null')
    except urllib.error.HTTPError as e:
        sys.exit(f'Fehler {e.code}: {e.read().decode()}')


def main():
    if len(sys.argv) < 2 or sys.argv[1] not in ('context', 'apply'):
        sys.exit(__doc__)
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stdin.reconfigure(encoding='utf-8')
    if sys.argv[1] == 'context':
        print(json.dumps(rpc('agent_context', {}), ensure_ascii=False, indent=1))
    else:
        src = sys.argv[2] if len(sys.argv) > 2 else '-'
        payload = json.load(sys.stdin) if src == '-' else json.loads(pathlib.Path(src).read_text(encoding='utf-8'))
        print(json.dumps(rpc('agent_apply', {'p_payload': payload}), ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
