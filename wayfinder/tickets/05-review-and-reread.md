---
title: Review and reread
type: wayfinder:prototype
status: closed
assignee: David Lawrence
blocked_by: [01-exercise-engine-model.md]
---

## Question

How do you revisit and reflect on what you've written, both mid-exercise and after completion? Replaces the site's end-of-exercise summary/email; covers reading view, per-exercise summary documents, and editing past answers.

## Resolution

Prototype (throwaway, invented sample Future Authoring writing, mid-exercise/complete toggle; variants A document, B by goal, C summary + revisit): on the throwaway branch `prototype/review-and-reread` at `prototypes/review-and-reread/index.html` (never merged to main), with screenshots alongside. Verdict: combine C's summary, B's per-Item page, A's search and export, and C's Revisit card.

Decisions:
1. **Summary page per Exercise** (C): the ideal-future summary on top, Items below in the chosen order, each showing the first line you wrote or "Not started". It is where a finished Exercise opens.
2. **Item page** (B): tapping an Item shows all its Responses together, with previous/next Item arrows; works for any Loop's Items (goal, fault, virtue, epoch, experience).
3. **Edit in place anywhere**, with autosave as in Writing experience; nothing locks after an Exercise is finished.
4. **Search and export** (A): search across all writing; "Copy all" and "Download as Markdown" on review pages. These replace the site's end-of-exercise email (no emailing).
5. **Revisit card** on the Summary page: one random past Response labelled with its source, plus "Another".
6. **Mid-exercise and finished use the same views**: unwritten parts read "Not written yet" with a "Continue here" link; no separate mode.

Edits replace the earlier text; **no version history in v1** (recorded in the map's fog).
