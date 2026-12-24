import { activeItems, orderedItems } from '../shared/definition.ts'
import type {
  ExerciseData,
  ExerciseDefinition,
  Item,
  StageDefinition,
  StepDefinition,
} from '../shared/types.ts'

export interface FlatStep {
  step: StepDefinition
  stage: StageDefinition
  /**
   * Identifies this stop in the route and in the saved Responses: the step id, or
   * "stepId@itemId" for a Step inside a Loop.
   */
  key: string
  /** Set for Steps inside a Loop: the Item this stop is about. */
  item?: Item
  loop?: { position: number; count: number; itemName: string }
  /** 0-based position among all stops of the Exercise. */
  index: number
  /** 0-based position within its Stage, and how many stops the Stage has. */
  indexInStage: number
  stageSize: number
}

/** Every stop of the Exercise in order. A Loop expands to one run of its Steps per Item, in Order-step order. */
export function flattenSteps(def: ExerciseDefinition, data: ExerciseData): FlatStep[] {
  const out: FlatStep[] = []
  for (const stage of def.stages) {
    const first = out.length
    for (const entry of stage.steps) {
      if (entry.kind !== 'loop') {
        out.push({ step: entry, stage, key: entry.id, index: out.length, indexInStage: 0, stageSize: 0 })
        continue
      }
      const orderStep = def.stages.flatMap((s) => s.steps).find((e) => e.id === entry.over)
      const listStep =
        orderStep?.kind === 'order'
          ? def.stages.flatMap((s) => s.steps).find((e) => e.id === orderStep.of)
          : undefined
      const itemName = listStep?.kind === 'list' ? listStep.itemName.singular : 'item'
      const items = orderedItems(def, data, entry.over)
      items.forEach((item, position) => {
        for (const step of entry.steps) {
          out.push({
            step,
            stage,
            key: `${step.id}@${item.id}`,
            item,
            loop: { position, count: items.length, itemName },
            index: out.length,
            indexInStage: 0,
            stageSize: 0,
          })
        }
      })
    }
    const size = out.length - first
    for (let i = first; i < out.length; i++) {
      out[i].indexInStage = i - first
      out[i].stageSize = size
    }
  }
  return out
}

/** A Step is Done when its minimum is met; a Guide, once you have moved past it. */
export function isDone(flat: FlatStep, data: ExerciseData): boolean {
  const { step } = flat
  switch (step.kind) {
    case 'write':
      return (data.responses[flat.key]?.text.trim().length ?? 0) > 0
    case 'list':
      return activeItems(data, step.id).length >= step.min
    case 'order':
      return data.order[step.id] !== undefined && activeItems(data, step.of).length > 0
    case 'guide':
      return data.seen[step.id] === true
  }
}

/** Moved past without finishing. Finishing it later clears this; it never blocks anything. */
export function isSkipped(flat: FlatStep, data: ExerciseData): boolean {
  return data.skipped[flat.key] === true && !isDone(flat, data)
}

/**
 * Opening an Exercise lands on the first Step neither Done nor skipped. If everything left is
 * skipped it lands on the first skipped one; null when every Step is Done.
 */
export function resumeKey(def: ExerciseDefinition, data: ExerciseData): string | null {
  const flat = flattenSteps(def, data)
  const open = flat.find((f) => !isDone(f, data) && !isSkipped(f, data))
  return (open ?? flat.find((f) => !isDone(f, data)))?.key ?? null
}

export type StopState = 'done' | 'skipped' | 'todo'

/** One stop of the trail: a Step, or for a Loop all of one Item's Steps together. */
export interface Stop {
  /** The first Step of the stop: where the trail takes you. */
  key: string
  stage: StageDefinition
  label: string
  keys: string[]
  state: StopState
}

/** The trail has one stop per Step, but a Loop is one stop per Item. */
export function trailStops(flat: FlatStep[], data: ExerciseData): Stop[] {
  const stops: Stop[] = []
  for (const f of flat) {
    const last = stops[stops.length - 1]
    if (f.item && last && last.keys.some((k) => k.endsWith(`@${f.item!.id}`)) && last.stage === f.stage) {
      last.keys.push(f.key)
      continue
    }
    stops.push({ key: f.key, stage: f.stage, label: f.item ? f.item.title : f.step.title, keys: [f.key], state: 'todo' })
  }
  const byKey = new Map(flat.map((f) => [f.key, f]))
  for (const stop of stops) {
    const parts = stop.keys.map((k) => byKey.get(k)!)
    stop.state = parts.every((p) => isDone(p, data)) ? 'done' : parts.some((p) => isSkipped(p, data)) ? 'skipped' : 'todo'
  }
  return stops
}

export interface TimeLeft {
  minutes: number
  /** True while the number of Items a Loop will run over is still unknown or below its minimum. */
  atLeast: boolean
}

/**
 * Time left from the suggested minutes of the Steps not yet Done (skipped Steps are left out: you
 * chose to move past them). Before a List has its minimum, Loops are counted for that minimum.
 */
export function timeLeft(def: ExerciseDefinition, data: ExerciseData): TimeLeft {
  const flat = flattenSteps(def, data)
  let minutes = 0
  for (const f of flat) {
    if (isDone(f, data) || isSkipped(f, data)) continue
    minutes += f.step.suggestedMinutes ?? 0
  }
  let atLeast = false
  const entries = def.stages.flatMap((s) => s.steps)
  for (const entry of entries) {
    if (entry.kind !== 'loop') continue
    const order = entries.find((e) => e.id === entry.over)
    const list = order?.kind === 'order' ? entries.find((e) => e.id === order.of) : undefined
    if (list?.kind !== 'list') continue
    const missing = Math.max(0, list.min - orderedItems(def, data, entry.over).length)
    if (missing > 0) {
      atLeast = true
      minutes += missing * entry.steps.reduce((sum, st) => sum + (st.suggestedMinutes ?? 0), 0)
    }
  }
  return { minutes, atLeast }
}

/** "about 1 h 57 min", "about 25 min", "less than a minute". */
export function formatMinutes(minutes: number): string {
  if (minutes < 1) return 'less than a minute'
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  return `about ${h > 0 ? `${h} h ` : ''}${m > 0 || h === 0 ? `${m} min` : ''}`.trim()
}

export function countWords(text: string): number {
  const t = text.trim()
  return t === '' ? 0 : t.split(/\s+/).length
}
