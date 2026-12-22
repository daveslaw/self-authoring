---
title: Home and next step
type: wayfinder:prototype
status: closed
assignee: David Lawrence
blocked_by: [04-progress-model.md]
---

## Question

What does the home screen show: the four exercises, recommended order, continue-where-you-left-off, progress at a glance? Replaces the table-based My Work page.

## Resolution

Prototype (throwaway, invented data, new / partway / all-finished situations; variants A today, B journey, C library): on the throwaway branch `prototype/home-and-next-step` at `prototypes/home-and-next-step/index.html` (never merged to main), with screenshots alongside. Verdict: combine A's single next-thing card with B's ordered path, plus C's Revisit strip.

Decisions:
1. **One "next thing" card on top** (A): Exercise, current Step, progress bar, time left, one button; resumes at the first Step not Done or skipped (Progress model).
2. **The four Exercises as an ordered path below** (B): a pin per Exercise (finished / current / to do), a one-line description, a rough time, and one button each: Begin, Continue, or Read your writing (opens that Exercise's summary page from Review and reread).
3. **The order is a suggestion**, never a lock. Default Faults, Future, Virtues, Past (from the site's own exercise-order guidance); a toggle switches to "Past first". Any Exercise can be started at any time.
4. **First visit**: the card reads "A good place to begin" with the first Exercise in your order.
5. **All finished**: the card becomes "Take a look back" with a line from your writing; the path remains as a way into each summary.
6. **Revisit strip** (C) at the bottom, shown only once something is written.
7. **Nothing else on home**: the old My Work page's vouchers, profile and account tables are dropped (not relevant to a personal app).

Edge cases: with two Exercises in progress the card shows the most recently worked one and the other stays marked in progress on the path. Switching to "Past first" partway reorders the path but finished and in-progress Exercises keep their state, and the card still follows what you're actually doing.
