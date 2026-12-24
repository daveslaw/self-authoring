---
title: Tech stack and storage
type: wayfinder:grilling
status: closed
assignee: David Lawrence
blocked_by: [01-exercise-engine-model.md, 08-local-storage-options.md]
---

## Question

Which framework/tooling and which storage approach do we build on, and what is the backup/export format for your writing?

## Resolution

Decided through grilling:
1. **Storage**: a tiny local Node server writes your writing to a folder of plain files. File System Access was dropped because Brave (the daily browser) blocks it by default; browser-only storage was dropped because clearing browsing data wipes it.
2. **Format**: one JSON file per Exercise is the source of truth (Items, Responses, Set-aside state). The Markdown export from Review and reread is generated from it on demand.
3. **Stack**: React + Vite + TypeScript; one small Node server (Hono or Express) serves the built app and exposes read/write endpoints for the JSON files.
4. **Safety and backup**: saves write to a temporary file then rename, so a crash never leaves half a file. The first save each day copies the folder to a dated snapshot, keeping the last 7. The data folder location is set in a small config file, so you can point it at a synced folder. This is separate from version history of edits, which stays out of v1.
5. **Running**: a double-click `.bat` starts the server and opens the app in Brave; the server listens on `127.0.0.1` only, with no login.
