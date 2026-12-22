---
label: wayfinder:map
title: Personal Self Authoring app
---

# Personal Self Authoring app

## Destination

A build-ready spec for a personal, local-first web app that reimagines the four Self Authoring exercises (Past, Present: Faults, Present: Virtues, Future) on one shared exercise engine, with a calm, engaging writing experience, clear progress through long exercises, and a good way to reread your own writing. Done when nothing is left to decide before building.

## Notes

- **Personal use only.** The exercise prompts belong to selfauthoring.com's authors; the app is never published or shared. Fresh start: no import of past writing from the site.
- **Runs locally** in the browser (Q8: local-first web app); phone-friendly layout is welcome but sync is not.
- **Priorities** (from charting): (a) writing should not feel like a dry form, (b) always know where you are and what's left, (e) rereading your writing afterwards. Dashboard and intro-screen fixes follow from these.
- **Reference material** (gitignored, private): `reference/flows.md` is the scraped screen-by-screen outline of all four exercises; `reference/*.json` holds per-screen headings, prompts and field types; `reference/screens/` holds screenshots. Scraper tools live in `tools/` and read credentials from `.env`.
- **Skills:** grilling tickets call `grilling` + `domain-modeling`; prototype tickets call `prototype`; consider `frontend-design` for visual work.
- **Working style:** ask the user one question at a time.
- **Planning only:** tickets produce decisions; throwaway prototypes are allowed for look-and-feel questions. The build is a separate effort after the map.

## Tracker convention (local markdown)

Tickets are files in `wayfinder/tickets/`. Frontmatter: `type` (wayfinder:research | prototype | grilling | task), `status` (open | closed), `assignee` (empty = unclaimed), `blocked_by` (list of ticket files). Frontier = open, unassigned tickets whose `blocked_by` are all closed. On resolution: add a `## Resolution` section, set `status: closed`, add a line below.

## Decisions so far

<!-- one line per closed ticket: [title](tickets/file.md): gist -->

- [Local-first storage options](tickets/08-local-storage-options.md): browser-only storage can be wiped by clearing browsing data; writing plain files to a folder (File System Access in Chrome/Edge, or a tiny local server) keeps writing readable and backed up by default.

## Not yet specified

- **AI reflection**: whether and how an AI (e.g. Claude) could reflect on or respond to your writing. Revisit once the engine, writing experience and storage are settled.
- **Exercise-specific screens**: Past Authoring's epoch/timeline view and Future Authoring's goal plan may want bespoke screens beyond the shared engine. Sharpens after the engine model.
- **Teaching content presentation**: how the personality background in Present: Faults is shown (if kept). Depends on content handling.
- **Build plan handoff**: how the finished spec is sliced for build sessions (milestones, first vertical slice).

## Out of scope

- **Phone app and cross-device sync**: v1 is a local-first browser app (decided while charting, Q8).
- **Import of past writing from selfauthoring.com**: fresh start (decided while charting, Q7).
- **Changes to the live selfauthoring.com site**: this is a personal redesign (Q5).
