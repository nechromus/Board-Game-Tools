# Lab hubs: one engine, a page per project

The Lab hub engine is `wienerschmaeh-lab/` (the Wiener Schmäh Lab itself). Another project gets its own Lab from it
with one small public config here. This repo is public: a config holds only what the page needs to start
(name, private repo, key name, storage prefix, director, theme). Everything else is read with the key from the
project's private `project.json`.

## Add a hub

1. Write `lab-hubs/<path>.json`:

```json
{
  "name": "Campaign Lab",        "short": "Campaign",
  "path": "campaign-lab",        "repo": "owner/private-repo",
  "key": "campaign-gh-token",    "prefix": "camp",
  "director": "André",
  "modules": ["apps", "review", "comments"],
  "theme": {"vars": {"--accent": "light-dark(#1f4e78,#7fb0e0)"}, "head_font": "Georgia,serif", "fonts_css": "https://fonts.googleapis.com/css2?family=…"}
}
```

2. Run `python3 lab-hubs/build.py`. It writes `<path>/index.html` and `<path>/app/index.html`; both load the
   engine's scripts from `../wienerschmaeh-lab/`. Never edit those two pages by hand.
3. Before any PR that touches the engine pages, run `python3 lab-hubs/build.py --check` (exit 1 when a hub page is out of date).

## What comes from where

| Part | Source |
| --- | --- |
| Name, repo, key name, director, theme | this config (public) |
| Storage prefix | this config. All of the hub's localStorage keys (its key, drafts, settings) live under `<prefix>:`, so two Labs on the same site never mix. The Wiener Schmäh Lab has no prefix, so André's stored key and drafts stay as they are. |
| Packages (title, lead) | `project.json` → `packages` |
| App shelves | `project.json` → `hub.shelves` (key → title; `work` and `docs` are not app shelves) |
| Modules shown | `project.json` → `hub.modules`, else this config's `modules`, else all |
| Catalogue, pages, decisions | `lab/lab.json` and `lab/<id>/` in the private repo, as before |

Modules the hub knows today: `since-last-visit`, `in-the-works`, `room` (packages and ▶ Start), `work-status`
(the latest line and its pin), `comments` and `time-machine` (their pins), `review`, `apps`, `ideas`, `play`. Needs you, Docs and the decision pages are the core and always on.

In a script: `Lab.HUB` (the config), `Lab.APP` (repo), `Lab.DIRECTOR`, `Lab.profile()` (project.json, cached) and `Lab.has(module)`.
