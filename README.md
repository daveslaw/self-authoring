# Self Authoring (personal)

A local-first reflective-writing app. The plan lives in `wayfinder/map.md`; terms in `GLOSSARY.md`.

## Run it

Double-click `start.bat`. It installs and builds on first run, starts the server on `http://127.0.0.1:4173` (this computer only) and opens Brave.

Your writing is saved as one JSON file per Exercise in `data/` (change the folder in `config.json`, see `config.example.json`). The first save each day also copies those files to `data/backups/<date>/`; the last 7 are kept. Keep the data folder out of git.

Exercise text lives in the gitignored `content/` folder; nothing is shipped in the repo.

## Develop

- `npm run dev:server` and `npm run dev:client` (two terminals; the client proxies `/api`)
- `npm test`, `npm run typecheck`, `npm run build`
