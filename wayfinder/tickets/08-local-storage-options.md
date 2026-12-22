---
title: Local-first storage options
type: wayfinder:research
status: closed
assignee:
blocked_by: []
---

## Question

For a personal, browser-based, local-first writing app on Windows, what are the viable ways to store long-form writing durably (IndexedDB/OPFS, File System Access API to a folder on disk, a tiny local server writing files, SQLite in the browser), and what are their durability, backup/export and eviction trade-offs?

## Context

Findings: [research/local-storage-options.md](../../research/local-storage-options.md)

## Resolution

Facts only, no decision (that belongs to Tech stack and storage):
- Browser storage (IndexedDB, OPFS, SQLite-wasm) shares one origin bucket: "Clear browsing data" wipes it; `persist()` only stops automatic eviction. Not human-readable; needs a built-in export.
- IndexedDB in Chrome 121+ defaults to relaxed durability; use `{durability:'strict'}` for saves.
- File System Access to a user-chosen folder: plain Markdown/JSON on disk, immune to browser clearing, folder is the backup. Chrome/Edge only; persistent permission via "Allow on every visit" (Chrome 122+) or automatic when installed as a PWA.
- Tiny local server (Node) writing files: any browser, no eviction; costs a running process; safe-save on Windows rename is unconfirmed by a Microsoft source.
