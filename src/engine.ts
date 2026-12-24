import type { ExerciseData, ExerciseDefinition, StageDefinition, StepDefinition } from '../shared/types.ts'

export interface FlatStep {
  step: StepDefinition
  stage: StageDefinition
  /** 0-based position among all Steps of the Exercise. */
  index: number
  /** 0-based position within its Stage. */
  indexInStage: number
}

/** Every Step of the Exercise in order. */
export function flattenSteps(def: ExerciseDefinition): FlatStep[] {
  const out: FlatStep[] = []
  for (const stage of def.stages) {
    stage.steps.forEach((step, indexInStage) => out.push({ step, stage, index: out.length, indexInStage }))
  }
  return out
}

/** A Write step is Done when it has any text (Exercise engine model). */
export function isDone(step: StepDefinition, data: ExerciseData): boolean {
  return (data.responses[step.id]?.text.trim().length ?? 0) > 0
}

/** Opening an Exercise lands on the first Step not Done; null when every Step is Done. */
export function resumeStepId(def: ExerciseDefinition, data: ExerciseData): string | null {
  return flattenSteps(def).find(({ step }) => !isDone(step, data))?.step.id ?? null
}

export function countWords(text: string): number {
  const t = text.trim()
  return t === '' ? 0 : t.split(/\s+/).length
}
