// Shapes shared by the server and the app. Terms follow GLOSSARY.md.

/** An Exercise definition: data read by the engine (lives in the gitignored content/ folder). */
export interface ExerciseDefinition {
  id: string
  title: string
  stages: StageDefinition[]
}

export interface StageDefinition {
  id: string
  title: string
  steps: StepDefinition[]
}

/** Slice 1 builds Write steps only; List, Pick, Order and Guide arrive in later slices. */
export type StepDefinition = WriteStepDefinition

export interface WriteStepDefinition {
  id: string
  kind: 'write'
  /** Short name for the step map and margin column, e.g. "Things to learn about". */
  title: string
  /** The Prompt's headline question. */
  question: string
  /** Follow-up questions shown beneath it. */
  hints?: string[]
  /** Suggested time in minutes: a quiet label, never a countdown. */
  suggestedMinutes?: number
}

/** What is saved for one Exercise: one JSON file per Exercise. */
export interface ExerciseData {
  version: 1
  exerciseId: string
  /** Responses keyed by step id (inside a Loop later: "stepId@itemId"). */
  responses: Record<string, ResponseRecord>
}

export interface ResponseRecord {
  text: string
  /** ISO timestamp of the last save. */
  updatedAt: string
}

export interface ExerciseSummary {
  id: string
  title: string
}

export interface ExercisePayload {
  definition: ExerciseDefinition
  data: ExerciseData
}
