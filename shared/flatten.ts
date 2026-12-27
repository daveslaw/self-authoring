import { loopItems, loopSource } from './definition.ts'
import type { ExerciseData, ExerciseDefinition, Item, StageDefinition, StepDefinition } from './types.ts'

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
  /** For an Item made inside another Loop: the Item it belongs to (an experience's epoch). */
  parent?: Item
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
      const itemName = loopSource(def, entry)?.itemName ?? 'item'
      const items = loopItems(def, data, entry)
      items.forEach(({ item, parent }, position) => {
        for (const step of entry.steps) {
          out.push({
            step,
            stage,
            key: `${step.id}@${item.id}`,
            item,
            parent,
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
