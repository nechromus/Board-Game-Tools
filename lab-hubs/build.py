#!/usr/bin/env python3
"""Build every Lab hub from the one engine in ../wienerschmaeh-lab/ (WienerSchmaeh #881).

A hub is one public config file here, lab-hubs/<id>.json. This script writes <path>/index.html and
<path>/app/index.html from the engine's two pages: the config goes in as window.LAB_HUB, script links point
at the engine, and the theme's colours and fonts go in as one extra style block. Everything else (packages,
shelves, modules, roles) comes from the project's private project.json once the key is in.

  python3 lab-hubs/build.py           write all hubs
  python3 lab-hubs/build.py --check   exit 1 if a hub page is out of date (run it before a PR)

The Wiener Schmäh Lab is the engine itself and needs no config.
"""
import json, re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
ENGINE = 'wienerschmaeh-lab'
PUBLIC = {'name', 'short', 'path', 'url', 'repo', 'data', 'key', 'key_shared', 'prefix', 'director', 'modules'}
REQUIRED = {'name', 'short', 'path', 'repo', 'key', 'prefix', 'director'}
SITE = 'https://nechromus.github.io/Board-Game-Tools/'


def fail(msg):
    sys.exit(f'lab-hubs: {msg}')


def load(p):
    try:
        h = json.loads(p.read_text())
    except Exception as e:
        fail(f'{p.name}: not JSON ({e})')
    miss = REQUIRED - set(h)
    if miss:
        fail(f'{p.name}: missing {", ".join(sorted(miss))}')
    extra = set(h) - PUBLIC - {'theme', '$comment'}
    if extra:
        fail(f'{p.name}: unknown keys {", ".join(sorted(extra))} (project details belong in the private project.json)')
    if h['path'] == ENGINE or not re.fullmatch(r'[a-z0-9][a-z0-9-]*', h['path']):
        fail(f'{p.name}: path must be a new folder name like "twow-lab"')
    if not re.fullmatch(r'[a-z0-9]+', h['prefix']):
        fail(f'{p.name}: prefix must be short letters/digits; only the Wiener Schmäh Lab has none')
    if p.stem != h['path']:
        fail(f'{p.name}: name the file after its path, {h["path"]}.json')
    h.setdefault('url', SITE + h['path'] + '/')
    return h


def theme_css(t):
    if not t:
        return ''
    out = []
    v = t.get('vars') or {}
    for k in v:
        if not re.fullmatch(r'--[a-z0-9-]+', k):
            fail(f'theme var {k!r}: must look like --name')
    if v:
        out.append(':root{' + ';'.join(f'{k}:{val}' for k, val in v.items()) + '}')
    if t.get('head_font'):
        out.append(f'h1{{font-family:{t["head_font"]}}}')
    if t.get('body_font'):
        out.append(f'body,input,textarea,button{{font-family:{t["body_font"]}}}')
    css = '\n'.join(out)
    if '</' in css:
        fail('theme may not contain "</"')
    fonts = f'<link rel="stylesheet" href="{t["fonts_css"]}">\n' if t.get('fonts_css') else ''
    return f'{fonts}<style id="hubtheme">/* theme of this hub, from lab-hubs/ */\n{css}\n</style>\n'


def make(src, h, up):
    """src: engine page text; up: path from the new page to the engine folder"""
    cfg = {k: h[k] for k in sorted(PUBLIC) if k in h}
    s = src
    s = s.replace('<script src="lab.js"></script>', '<script src="../lab.js"></script>')  # one form for both pages
    s, n = re.subn(r'<script src="\.\./lab\.js"></script>',
                   lambda m: '<script>window.LAB_HUB=' + json.dumps(cfg, ensure_ascii=False).replace('</', '<\\/') +
                             f';</script>\n<script src="{up}lab.js"></script>', s, count=1)
    if n != 1:
        fail('engine page has no lab.js script tag')
    s = re.sub(r'<script src="(?:\.\./)?(zoom|apps|comments|help|refs|decide|review)\.js"></script>',
               lambda m: f'<script src="{up}{m.group(1)}.js"></script>', s)
    s = s.replace('<title>Wiener Schmäh Lab</title>', f'<title>{h["name"]}</title>')
    s = s.replace('<title>WS Lab</title>', f'<title>{h["short"]}</title>')
    s = s.replace('>Wiener Schmäh Lab</h1>', f'>{h["name"]}</h1>').replace('>WS Lab</h1>', f'>{h["short"]}</h1>')
    s = s.replace('<code class="hubrepo">WienerSchmaeh</code>', f'<code class="hubrepo">{h["repo"].split("/")[1]}</code>')
    s = s.replace('value="wienerschmaeh-lab" hidden readonly', f'value="{h["path"]}" hidden readonly')
    s = s.replace('</head>', theme_css(h.get('theme')) + '</head>', 1)
    head = f'<!-- Built by lab-hubs/build.py from {ENGINE}/ for lab-hubs/{h["path"]}.json. Do not edit: change the engine or the config. -->\n'
    return s.replace('<!doctype html>\n', '<!doctype html>\n' + head, 1)


def main():
    check = '--check' in sys.argv
    eng = ROOT / ENGINE
    pages = {'index.html': (eng / 'index.html').read_text(), 'app/index.html': (eng / 'app/index.html').read_text()}
    stale = []
    for p in sorted((ROOT / 'lab-hubs').glob('*.json')):
        h = load(p)
        for rel, src in pages.items():
            # the scripts stay in the engine folder, beside the hub folder
            out = make(src, h, ('../' if rel == 'index.html' else '../../') + ENGINE + '/')
            dst = ROOT / h['path'] / rel
            if check:
                if not dst.exists() or dst.read_text() != out:
                    stale.append(str(dst.relative_to(ROOT)))
            else:
                dst.parent.mkdir(parents=True, exist_ok=True)
                dst.write_text(out)
                print('wrote', dst.relative_to(ROOT))
    if check and stale:
        fail('out of date, run python3 lab-hubs/build.py: ' + ', '.join(stale))
    if check:
        print('lab-hubs: all hubs up to date')


if __name__ == '__main__':
    main()
