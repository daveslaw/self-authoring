---
title: Visual direction
type: wayfinder:prototype
status: closed
assignee: David Lawrence
blocked_by: [03-writing-experience.md]
---

## Question

What is the app's look: typography, colour, spacing, tone, and a small component set? Builds on the feel chosen in Writing experience.

## Resolution

Prototype (throwaway, three directions of the same screen: next-thing card, one Write step, trail, small component set; switch with `#A` `#B` `#C` or arrow keys) on the throwaway branch `prototype/visual-direction` at `prototypes/visual-direction/index.html` (never merged to main). Directions: **A** Lamplight (dusk blue, serif), **B** Daylight notebook (sage, rounded sans), **C** Manuscript (white page, book type, margin column). Verdict: **B with C's margin column.**

The look:
1. **Tone and colour**: B's daylight notebook. Sage-tinted paper background, white writing card, one green accent, soft rounded corners; friendly, light, not dark. Exact hex values are the build's to take from the prototype.
2. **Type**: B's rounded humanist sans (Figtree in the prototype); a large semibold question over a muted hint line.
3. **Writing surface**: B's lined card with generous padding.
4. **Progress and position**: C's margin column to the right of the page replaces B's left step-map rail: current place ("Goals · 4 of 7", the Item name), the suggested time for this Step, and time left in the Exercise, with Background as a quiet link. The full step map stays an on-demand panel (Writing experience, Progress model).
5. **Next thing card**: B's bold accent-coloured banner with a single Continue button.
6. **Components**: B's rounded chips (current, Skipped, Set aside) and white Item pills.
7. **Narrow screens**: the margin column drops away, as in the prototype; its content moves behind the step-map button.
