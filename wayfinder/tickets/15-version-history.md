---
title: Version history of edits
type: wayfinder:grilling
status: closed
assignee: David Lawrence
blocked_by: []
---

## Question

When you edit a Response, are earlier versions kept, and how would you get them back? Review and reread decided edit-in-place; storage is now one JSON file per Exercise with daily snapshots of the folder (Tech stack and storage).

## Resolution

Decided through grilling:
1. **Earlier versions are kept** for every Response, stored in the same Exercise JSON file as the Response itself (not in git; the app manages them).
2. **When a version is saved**: on leaving the Step (Back, Next or the map) or closing the app, only if the text changed since the last version. Autosave still saves the current text continuously.
3. **No pruning**: all versions are kept (writing is small text).
4. **Getting them back**: an "Earlier versions" link on each Response on the reading pages only (per-Item and per-Exercise from Review and reread), not on the writing screen. It lists dated versions you can read. "Restore this version" makes one current and keeps the text it replaced as a version, so restoring never loses anything.
