---
title: Content handling
type: wayfinder:grilling
status: closed
assignee: David Lawrence
blocked_by: []
---

## Question

Do we keep the original exercise prompts and checklists word-for-word, condense them, or rewrite in your own voice? Covers instruction text, the long personality-teaching intro in Present: Faults, time estimates and the 30-item trait checklists.

## Resolution

Vocabulary added to [GLOSSARY.md](../../GLOSSARY.md): **Prompt**, **Background**; **Catalog** now accepts your own entries.

Decisions:
1. **Prompts keep the original substance**, restructured for the screen: one headline question, follow-up questions as hints beneath, and a suggested time. Not word-for-word copying, not a rewrite in your own voice.
2. **Guidance is condensed**: one short Guide step per Stage; the original fuller material (e.g. Faults' ~12 personality-teaching screens) becomes optional **Background**, available at any time, never required.
3. **No character cap** (the original limits each answer to 2000 characters). Time cues stay as a soft *suggested time* on each Prompt; how it shows on screen (timer, word target, nothing) belongs to Writing experience.
4. **Catalog phrases are kept word for word** (the 30 phrases per trait for Faults and Virtues), and you can **add your own entry** to any Pick step; it becomes an Item like a picked one.
5. **Source and storage**: exercise definitions are built from the text scraped into `reference/`, gaps filled by hand, and live in a **gitignored `content/` folder** apart from the app code, so the authors' text never leaves your machine even if the code is shared.
