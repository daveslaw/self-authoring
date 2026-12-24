// Shapes shared by the server and the app. Terms follow GLOSSARY.md.

/** An Exercise definition: data read by the engine (lives in the gitignored content/ folder). */
export interface ExerciseDefinition {
  id: string
  title: string
  /** One line for the Home path. */
  description?: string
  stages: StageDefinition[]
}

export interface StageDefinition {
  id: string
  title: string
  steps: StageEntry[]
  /** Optional fuller reading for this Stage, always available, never required. */
  background?: BackgroundDefinition
}

export interface BackgroundDefinition {
  pages: BackgroundPage[]
}

export interface BackgroundPage {
  id: string
  title: string
  paragraphs: string[]
}

/** A Stage holds Steps and Loops. A Loop repeats its Steps once per Item (never nested). */
export type StageEntry = StepDefinition | LoopDefinition

export type StepDefinition =
  | WriteStepDefinition
  | ListStepDefinition
  | OrderStepDefinition
  | GuideStepDefinition

interface StepBase {
  id: string
  /** Short name for the margin column and step map, e.g. "Things to learn about". */
  title: string
  /** The Background page about this Step's topic: the Background link opens there. */
  backgroundPage?: string
}

export interface WriteStepDefinition extends StepBase {
  kind: 'write'
  /** The Prompt's headline question. */
  question: string
  /** Follow-up questions shown beneath it. */
  hints?: string[]
  /** Suggested time in minutes: a quiet label, never a countdown. */
  suggestedMinutes?: number
  /** A short answer (a title) rather than an open page. */
  singleLine?: boolean
}

/** You create several Items of your own, between a minimum and a maximum. */
export interface ListStepDefinition extends StepBase {
  kind: 'list'
  question: string
  hints?: string[]
  suggestedMinutes?: number
  /** What the Items are called in the UI, e.g. goal / goals. */
  itemName: { singular: string; plural: string }
  min: number
  max: number
  /** Each Item may carry a short description. */
  withText?: boolean
}

/** You put the Items of a List step in priority order. */
export interface OrderStepDefinition extends StepBase {
  kind: 'order'
  question: string
  hints?: string[]
  suggestedMinutes?: number
  /** Id of the List step whose Items are ordered. */
  of: string
}

/** Coaching text; asks for no input. */
export interface GuideStepDefinition extends StepBase {
  kind: 'guide'
  heading: string
  paragraphs: string[]
  suggestedMinutes?: number
}

export interface LoopDefinition {
  kind: 'loop'
  id: string
  /** Id of the Order step whose Items (in that order) the Loop runs over. */
  over: string
  steps: WriteStepDefinition[]
}

/** Something you create in a List step that later Steps refer back to. */
export interface Item {
  id: string
  title: string
  text?: string
  /** Removed from the flow but kept; restored if the Item returns. */
  setAside?: boolean
}

/** What is saved for one Exercise: one JSON file per Exercise. */
export interface ExerciseData {
  version: 1
  exerciseId: string
  /** Responses keyed by step id; inside a Loop: "stepId@itemId". */
  responses: Record<string, ResponseRecord>
  /** Items created in each List step, keyed by the List step's id. */
  items: Record<string, Item[]>
  /** Saved Item order for each Order step: Item ids. */
  order: Record<string, string[]>
  /** Guide steps you have moved past. */
  seen: Record<string, true>
  /** Stops you moved past without finishing (keyed like responses). Never blocks anything. */
  skipped: Record<string, true>
}

export interface ResponseRecord {
  text: string
  /** ISO timestamp of the last save. */
  updatedAt: string
  /** Earlier versions, oldest first: one is kept on leaving a Step if the text changed. Never pruned. */
  versions?: ResponseVersion[]
}

export interface ResponseVersion {
  text: string
  /** ISO timestamp of when this text was last saved. */
  savedAt: string
}

export interface ExerciseSummary {
  id: string
  title: string
  description?: string
}

/** Small preferences kept next to your writing (data/app-settings.json). */
export interface Settings {
  /** Home suggests Past Authoring first instead of last. */
  pastFirst: boolean
  /** The calendar reminder you last made, so the form remembers it. Days are 0 (Sunday) to 6. */
  reminder: { days: number[]; time: string } | null
}

export const defaultSettings = (): Settings => ({ pastFirst: false, reminder: null })

export interface ExercisePayload {
  definition: ExerciseDefinition
  data: ExerciseData
}
