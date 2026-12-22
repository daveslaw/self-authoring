# Self Authoring

A personal app for working through four guided reflective-writing exercises about your past, present and future.

## Language

**Exercise**:
One of the four guided writing programs: Past Authoring, Present Authoring: Faults, Present Authoring: Virtues, Future Authoring.
_Avoid_: Program, workbook, module, assessment

**Stage**:
A major phase of an **Exercise**, made of a sequence of **Steps** (e.g. Future Authoring's ideal-future stage and goals stage).
_Avoid_: Section, part, chapter, phase

**Step**:
One screen within a **Stage** asking for one thing: writing, picking, ordering, or reading guidance.
_Avoid_: Page, screen, question

**Item**:
Something you create or choose in one **Step** that later **Steps** refer back to, shown under its concrete name (a goal, epoch, experience, fault or virtue). It has a title and optional short text.
_Avoid_: Entry, element, thing (use the concrete name only in the UI)

**Loop**:
A fixed sequence of **Steps** repeated once per **Item** from an earlier **List step**, **Pick step** or **Order step**, finishing all of one **Item** before the next. A **Loop** never contains another **Loop**; **Items** created inside it belong to the **Item** they were created for (an experience belongs to its epoch).
_Avoid_: Repeat, iteration, per-item section

**Prompt**:
The question a **Write step** asks: one headline question, optional follow-up hints, and a suggested time.
_Avoid_: Question text, instructions

**Background**:
Optional fuller reading attached to a **Stage** (e.g. the personality-trait material in Present Authoring: Faults), available at any time but never required.
_Avoid_: Read more, teaching screens, theory

**Response**:
Your free text for one **Write step**; inside a **Loop**, there is one **Response** per **Item** per **Step**.
_Avoid_: Answer, entry, essay

**Set aside**:
The state of **Responses** whose **Item** has been removed or deselected: hidden from the **Exercise** flow but kept, and restored if the **Item** returns.
_Avoid_: Deleted, orphaned, archived

**Catalog**:
A fixed set of candidate **Items** supplied by an **Exercise** (e.g. the 30 faults listed under one personality trait); entries become **Items** when you pick them, and you may add your own entry alongside them.
_Avoid_: Checklist, options, bank

**Done**:
A **Step** is done when its minimum is met (any text for a **Write step**; the minimum count for a **List step** or **Pick step**). An **Exercise** is complete when every **Step** is done.
_Avoid_: Submitted, finished, saved

### Kinds of Step

**Write step**:
A **Step** where you answer one prompt in free text.
_Avoid_: Essay, text question

**List step**:
A **Step** where you create several **Items** of your own, between a minimum and a maximum.
_Avoid_: Multi-entry, repeater

**Pick step**:
A **Step** where you choose **Items** from a **Catalog** or from earlier **Items**, between a minimum and a maximum.
_Avoid_: Checklist, selection, multiple choice

**Order step**:
A **Step** where you put chosen **Items** in priority order.
_Avoid_: Prioritize, rank, sort

**Guide step**:
A **Step** that coaches you with reading material and asks for no input.
_Avoid_: Info page, intro, instructions
