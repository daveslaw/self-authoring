---
title: Progress model
type: wayfinder:prototype
status: closed
assignee: David Lawrence
blocked_by: [01-exercise-engine-model.md]
---

## Question

How do you always know where you are and what's left in a multi-hour exercise? Stages vs sections vs a section map, honest progress (the site's % jumps 20->64), resume points, and how per-item loops (8 goals x 5 prompts) are shown.

## Resolution

Prototype (throwaway, Future Authoring modelled as 55 Steps incl. an 8-goal Loop with placeholder suggested minutes; variants A chapters, B outline, C trail): on the throwaway branch `prototype/progress-model` at `prototypes/progress-model/index.html` (never merged to main), with screenshots alongside. Verdict: combine C's trail, B's outline and B's time-left.

Decisions:
1. **Orientation trail (C)**, always visible but slim: milestones per Stage, with a Loop shown as one stop per Item ("You're at Goal 2, stop 6 of 13").
2. **Full map (B)** on demand: the outline of Stages, Steps and Loop Items (five dots per Item); it is the same closed-by-default step map panel from Writing experience.
3. **Time left, not a percentage**: "about 1 h 57 min left", summed from the suggested time of unfinished Steps. No overall percentage (it jumps unevenly across long and short Steps).
4. **Skipped Steps stay visible** in trail and map, with a quiet "1 step skipped" note linking back; they never count as Done and never block Next.
5. **Resume point**: opening an Exercise lands on the first Step that is neither Done nor skipped, with a "Continue where you left off" line.

Edge cases: before the goals are listed the Loop length is unknown, so time left assumes the minimum (6 goals) and is labelled "at least", then corrects once listed. Adding or removing a goal updates trail and time left immediately; removed goals' Responses are set aside (Exercise engine model).
