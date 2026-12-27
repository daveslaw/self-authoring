import type {
  ExerciseData,
  ExerciseDefinition,
  Item,
  ListStepDefinition,
  LoopDefinition,
  PickStepDefinition,
  StepDefinition,
  WriteStepDefinition,
} from './types.ts'

export interface Located {
  step: StepDefinition
  /** Set when the Step sits inside a Loop. */
  loop?: LoopDefinition
}

/** Every Step of the definition (including those inside Loops), without expanding Loops. */
export function locateSteps(def: ExerciseDefinition): Located[] {
  const out: Located[] = []
  for (const stage of def.stages) {
    for (const entry of stage.steps) {
      if (entry.kind === 'loop') for (const step of entry.steps) out.push({ step, loop: entry })
      else out.push({ step: entry })
    }
  }
  return out
}

export const findStep = (def: ExerciseDefinition, id: string) => locateSteps(def).find((l) => l.step.id === id)

/** The Items of a List or Pick step that are in the flow: not set aside and with a title. `key` is the step id, or "stepId@parentItemId" inside a Loop. */
export function activeItems(data: ExerciseData, key: string): Item[] {
  return (data.items[key] ?? []).filter((i) => !i.setAside && i.title.trim() !== '')
}

/** An Item with the parent Item it belongs to (an experience's epoch), if any. */
export interface Placed {
  item: Item
  parent?: Item
}

/** The Items made or picked in a List or Pick step; for a List inside a Loop, those of all parents, parent by parent. */
export function itemsOfStep(def: ExerciseDefinition, data: ExerciseData, stepId: string): Placed[] {
  const found = findStep(def, stepId)
  if (!found || (found.step.kind !== 'list' && found.step.kind !== 'pick')) return []
  if (!found.loop) return activeItems(data, stepId).map((item) => ({ item }))
  return loopItems(def, data, found.loop).flatMap(({ item: parent }) =>
    activeItems(data, `${stepId}@${parent.id}`).map((item) => ({ item, parent })),
  )
}

/** The choices of a Pick step, in groups: its Catalog, and the Items of the steps it picks from (grouped by parent Item where there is one). */
export function pickGroups(def: ExerciseDefinition, data: ExerciseData, step: PickStepDefinition): { title?: string; items: Item[] }[] {
  const groups: { title?: string; items: Item[] }[] = []
  if (step.catalog) groups.push({ items: step.catalog.map((c) => ({ id: c.id, title: c.title })) })
  for (const from of step.from ?? []) {
    const found = findStep(def, from)
    if (!found) continue
    if (found.loop) {
      for (const { item: parent } of loopItems(def, data, found.loop)) {
        const items = activeItems(data, `${from}@${parent.id}`)
        if (items.length) groups.push({ title: parent.title, items })
      }
    } else {
      const items = activeItems(data, from)
      if (items.length) groups.push({ title: found.step.title, items })
    }
  }
  return groups
}

/** The Items a Loop runs over, in order. */
export function loopItems(def: ExerciseDefinition, data: ExerciseData, loop: LoopDefinition): Placed[] {
  const source = findStep(def, loop.over)?.step
  if (source?.kind === 'order') return orderedItems(def, data, source.id).map((item) => ({ item }))
  if (source?.kind === 'list' || source?.kind === 'pick') return itemsOfStep(def, data, source.id)
  return []
}

/** The step the Loop's Items come from (through an Order step if there is one), and what the Items are called. */
export function loopSource(def: ExerciseDefinition, loop: LoopDefinition): { step: ListStepDefinition | PickStepDefinition; itemName: string } | null {
  let step = findStep(def, loop.over)?.step
  if (step?.kind === 'order') step = findStep(def, step.of)?.step
  return step?.kind === 'list' || step?.kind === 'pick' ? { step, itemName: step.itemName.singular } : null
}

/** The Items of an Order step in your chosen order; Items not yet placed follow in list order. */
export function orderedItems(def: ExerciseDefinition, data: ExerciseData, orderStepId: string): Item[] {
  const step = findStep(def, orderStepId)?.step
  if (!step || step.kind !== 'order') return []
  const active = itemsOfStep(def, data, step.of).map((p) => p.item)
  const saved = data.order[orderStepId] ?? []
  const byId = new Map(active.map((i) => [i.id, i]))
  const placed = saved.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []))
  const placedIds = new Set(placed.map((i) => i.id))
  return [...placed, ...active.filter((i) => !placedIds.has(i.id))]
}

/**
 * The minimum number of Items a Loop will certainly run over (from its source step), or 0 when
 * that can't be known yet (Items made inside another Loop).
 */
export function loopMinimum(def: ExerciseDefinition, loop: LoopDefinition): number {
  const source = loopSource(def, loop)
  if (!source || findStep(def, source.step.id)?.loop) return 0
  return source.step.min
}

export const emptyData = (exerciseId: string): ExerciseData => ({
  version: 1,
  exerciseId,
  responses: {},
  items: {},
  order: {},
  seen: {},
  skipped: {},
})

/** Fill in anything an older file doesn't have. */
export function normalizeData(raw: Partial<ExerciseData>, exerciseId: string): ExerciseData {
  return { ...emptyData(exerciseId), ...raw, version: 1 }
}

export const isWrite = (s: StepDefinition): s is WriteStepDefinition => s.kind === 'write'
