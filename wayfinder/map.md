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
- **Vocabulary:** use the terms in `GLOSSARY.md` (Exercise, Stage, Step, Item, Loop, Response…) in every ticket.
- **Planning only:** tickets produce decisions; throwaway prototypes are allowed for look-and-feel questions. The build is a separate effort after the map.

## Tracker convention (local markdown)

Tickets are files in `wayfinder/tickets/`. Frontmatter: `type` (wayfinder:research | prototype | grilling | task), `status` (open | closed), `assignee` (empty = unclaimed), `blocked_by` (list of ticket files). Frontier = open, unassigned tickets whose `blocked_by` are all closed. On resolution: add a `## Resolution` section, set `status: closed`, add a line below.

## Decisions so far

<!-- one line per closed ticket: [title](tickets/file.md): gist -->

- [Exercise engine model](tickets/01-exercise-engine-model.md): one data-driven engine of Exercise → Stage → Step (Write, List, Pick, Order, Guide) with Items, Catalogs and per-Item Loops; soft progression; removed Items set Responses aside, never delete them. Terms in GLOSSARY.md.
- [Content handling](tickets/02-content-handling.md): prompts keep their substance but are restructured (headline question, hints, suggested time); Guide steps condensed with the full material as optional Background; no character cap; Catalog phrases verbatim plus your own entries; exercise text lives in a gitignored `content/` folder.
- [Writing experience](tickets/03-writing-experience.md): a quiet single-column page where the prompt fades while you type, small autosave/word-count text, suggested time as a label (no countdown), step map as a closed-by-default side panel, Background in a drawer; Next never blocked. Prototype on branch `prototype/writing-experience`.
- [Progress model](tickets/04-progress-model.md): a slim always-visible trail (a Loop is one stop per Item) plus the full map on demand; time left from suggested minutes instead of a percentage; skipped Steps stay visible; resume at the first Step not done or skipped. Prototype on branch `prototype/progress-model`.
- [Review and reread](tickets/05-review-and-reread.md): a per-Exercise summary page, a per-Item page showing all its Responses together, edit in place anywhere, search and Markdown export instead of the site's email, and a Revisit card; mid-exercise and finished use the same views. Prototype on branch `prototype/review-and-reread`.
- [Home and next step](tickets/06-home-and-next-step.md): one "next thing" card (resume or begin) above the four Exercises as an ordered path with Begin / Continue / Read your writing; order is a suggestion (Faults, Future, Virtues, Past, or Past first); Revisit strip once something is written; vouchers and account tables dropped. Prototype on branch `prototype/home-and-next-step`.
- [Local-first storage options](tickets/08-local-storage-options.md): browser-only storage can be wiped by clearing browsing data; writing plain files to a folder (File System Access in Chrome/Edge, or a tiny local server) keeps writing readable and backed up by default.
- [Visual direction](tickets/07-visual-direction.md): Daylight notebook look (sage paper, white lined writing card, one green accent, rounded sans) with a right-hand margin column for place, suggested time and time left; accent "next thing" banner. Prototype on branch `prototype/visual-direction`.
- [Tech stack and storage](tickets/09-tech-stack-and-storage.md): a tiny local Node server (Brave blocks File System Access) writes one JSON file per Exercise to a folder, with Markdown export on demand; React + Vite + TypeScript; safe saves plus daily snapshots (last 7); a double-click `.bat` start, localhost only.
- [Engagement beyond writing](tickets/10-engagement-beyond-writing.md): optional calendar (`.ics`) reminders you set yourself; "a good place to stop" markers at Stage and Loop Item ends; a quiet closing screen after each Stage or Exercise; no time-boxed sessions, streaks or badges.
- [Background presentation](tickets/13-background-presentation.md): drawer opens on a contents list and reopens where you left off, plus a Background line in the step map; the link opens at the current topic's page; never proactive and never tracked.
- [Version history of edits](tickets/15-version-history.md): every Response keeps earlier versions in its Exercise file, saved on leaving a Step if changed and never pruned; an "Earlier versions" link with Restore on the reading pages only.
- [Exercise-specific screens](tickets/12-exercise-specific-screens.md): only Past Authoring gets its own Summary view (a vertical story spine of epochs and experiences); Future, Faults and Virtues keep the plain list. An Exercise definition names its Summary view. Prototype on branch `prototype/exercise-specific-screens`.
- [Build plan handoff](tickets/14-build-plan-handoff.md): six build slices, starting with a thin end-to-end Write-step slice on Future Authoring Stage 1; dark mode, phone polish and shortcuts deferred.

## Build plan

Each build session starts from this map, `GLOSSARY.md` and the tickets for its slice. Each slice leaves something usable.

1. **First slice**: `.bat` start, safe-saving local server, engine reading one Exercise definition, the Write step screen, resume. Content: Future Authoring Stage 1 (all Write steps).
2. **Future Authoring complete**: List, Order and Guide steps, Loops over goals, Set aside.
3. **Knowing where you are**: trail, step map, time left, skipped Steps, Background drawer.
4. **Reading your writing**: Summary and Item pages, edit in place, earlier versions, search, Markdown export, Revisit card.
5. **Home and engagement**: next-thing card, ordered path, `.ics` reminders, stopping points, closing screens.
6. **The other three Exercises**: Faults and Virtues (Pick with Catalogs), then Past (epochs, nested Loops, story Summary).

**Deferred past slice 6**: dark mode, dedicated phone-friendly polish, keyboard shortcuts.

**Note for the build**: keep the data folder outside the repo (or gitignored); it holds your private writing.

## Not yet specified


## Out of scope

- **Phone app and cross-device sync**: v1 is a local-first browser app (decided while charting, Q8).
- **Import of past writing from selfauthoring.com**: fresh start (decided while charting, Q7).
- **Changes to the live selfauthoring.com site**: this is a personal redesign (Q5).
- **AI reflection**: no AI responding to or reflecting on your writing in v1; your writing never leaves your machine. Ruled out while working [AI reflection](tickets/11-ai-reflection.md); a later effort if ever wanted.
