---
title: Exercise engine model
type: wayfinder:grilling
status: closed
assignee: David Lawrence
blocked_by: []
---

## Question

What are the shared building blocks of the exercise engine (candidates seen in reference/flows.md: free-write prompt, pick-from-list with min/max, prioritize, per-item prompt loop, summary/review), what are they called, and how is each of the four exercises assembled from them? Output: glossary terms in GLOSSARY.md and a per-exercise composition.

## Resolution

Vocabulary is in [GLOSSARY.md](../../GLOSSARY.md): **Exercise → Stage → Step**; five step kinds (**Write, List, Pick, Order, Guide**); **Item** (anything created or picked that later steps refer to); **Catalog** (built-in set; picks become Items); **Loop** (fixed steps repeated per Item, item by item, in Order-step order; never nested; child Items remember their parent); **Response**; **Set aside**; **Done**.

Decisions:
1. Removing or deselecting an Item **sets its Responses aside**, never deletes them silently; deletion is a separate explicit action.
2. **Soft progression**: a Step is Done when its minimum is met; you may move past unfinished Steps; only blocked where a Loop/Pick needs Items that don't exist yet.
3. Each Exercise is a **data definition** (Stages, Steps, prompts, Catalogs, Loops) read by one engine, not hand-coded screens.

Composition (wording and exact counts finalised in Content handling; closing summaries belong to Review and reread):
- **Future Authoring**: Stage *Ideal Future*: Write 1.1–1.8, Write ideal-future summary, Write future to avoid. Stage *Goals*: Guide, Write title + description, List goals (6–8), Order goals, Loop over goals [Write motives, impact, strategies, obstacles, monitoring], Guide future steps.
- **Present: Faults**: Stage *Background*: ~8 Guide. Stage *Selection*: 5 Pick from trait Catalogs (2–10 each), Pick final selection from those, Order. Stage *Analysis*: Loop over faults [Write experience, alternative outcome, guidelines], Guide conclusion.
- **Present: Virtues**: as Faults with virtue Catalogs and a one-Guide Background.
- **Past Authoring**: Stage *Epochs*: List epochs (≤7). Stage *Experiences*: Loop over epochs [List significant experiences]. Stage *Effects*: Loop over all experiences [Write analysis of effects]. Stage *Critical experiences*: Pick 1–10 from experiences, Loop [Write analysis], Guide conclusion.
