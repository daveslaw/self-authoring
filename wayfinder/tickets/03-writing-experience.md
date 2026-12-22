---
title: Writing experience
type: wayfinder:prototype
status: closed
assignee: David Lawrence
blocked_by: []
---

## Question

What makes a single writing screen calm and engaging rather than a dry form? Explore with a throwaway prototype: prompt placement, focus mode, autosave feedback, word count / gentle targets, how 'next' feels.

## Resolution

Prototype (throwaway, three variants of one Write step, switch with `#A` `#B` `#C` or arrow keys): on the throwaway branch `prototype/writing-experience` at `prototypes/writing-experience/index.html` (never merged to main), with screenshots alongside. Variants: **A** quiet page, **B** focus (prompt steps back while typing), **C** companion (step map + prompt + writing columns). Verdict: take a combination, A's page + B's fading prompt + C's step map as an optional panel.

The Write step screen:
1. **Page**: A's quiet single-column document; one large-serif question, one italic line of hints, generous margins. Colours/light-dark/fonts deferred to Visual direction.
2. **Prompt fades while you write** (B): question and hints shrink and dim as you type, return when you pause; never cover the text.
3. **Suggested time** is a small quiet label ("about 2 min"); **no countdown timer** (pressure).
4. **Word count and save status** in small always-visible text, no word target; autosave as you type.
5. **Step map** (C) as a side panel, **closed by default**, opened by a button; how it shows progress is decided in Progress model.
6. **Background** opens in a drawer from a quiet link on any Step; never leaves the writing.
7. **Back / Next** at the bottom; Next is never blocked (soft Done, per Exercise engine model).
