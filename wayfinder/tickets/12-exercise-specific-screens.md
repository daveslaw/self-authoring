---
title: Exercise-specific screens
type: wayfinder:prototype
status: closed
assignee: David Lawrence
blocked_by: []
---

## Question

Do Past Authoring's epochs deserve a timeline view and Future Authoring's goals a plan view, as presentations of List and Loop data on the shared engine? Decide with a throwaway prototype, building on the Progress model trail and the Review and reread pages.

## Resolution

Prototype (throwaway, invented data, Past and Future toggle; variants A plain list, B horizontal timeline / goals-by-plan grid, C vertical story spine / goal ladder) on the throwaway branch `prototype/exercise-specific-screens` at `prototypes/exercise-specific-screens/index.html` (never merged to main). Verdict: **C for Past, A for Future.**

Decisions:
1. **Past Authoring's Summary page uses the story view (C)**: a vertical spine with each epoch as a chapter (name and age range) and its experiences hanging beneath it, critical experiences marked. It is a presentation of the epoch List and its experience Loop data, not new data; tapping an Item still opens the Item page from Review and reread.
2. **Future Authoring, Faults and Virtues keep the engine's plain list (A)**: Items as rows with a quiet "3 of 5 parts written" line. No goals grid or ladder.
3. **Engine consequence**: an Exercise definition may name a Summary view; the default is the plain list, and Past Authoring names the story view. This is the only Exercise-specific screen in v1.
4. Writing screens, trail and map are unchanged for all four Exercises; this decision concerns only how Items are shown when rereading.

Not tested: whether the epoch List step itself (entering age ranges) should look like a timeline; the plain List step stands unless the build shows a need.
