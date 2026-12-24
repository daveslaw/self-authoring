import type {
  ExerciseData,
  ExerciseDefinition,
  Item,
  LoopDefinition,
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

/** The Items of a List step that are in the flow: not set aside and with a title. */
export function activeItems(data: ExerciseData, listStepId: string): Item[] {
  return (data.items[listStepId] ?? []).filter((i) => !i.setAside && i.title.trim() !== '')
}

/** The Items of an Order step in your chosen order; Items not yet placed follow in list order. */
export function orderedItems(def: ExerciseDefinition, data: ExerciseData, orderStepId: string): Item[] {
  const step = findStep(def, orderStepId)?.step
  if (!step || step.kind !== 'order') return []
  const active = activeItems(data, step.of)
  const saved = data.order[orderStepId] ?? []
  const byId = new Map(active.map((i) => [i.id, i]))
  const placed = saved.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []))
  const placedIds = new Set(placed.map((i) => i.id))
  return [...placed, ...active.filter((i) => !placedIds.has(i.id))]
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
