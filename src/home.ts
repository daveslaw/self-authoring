import { emptyData } from '../shared/definition.ts'
import type { ExerciseData, ExerciseDefinition } from '../shared/types.ts'
import { flattenSteps, isDone, resumeKey, timeLeft, trailStops, type TimeLeft } from './engine.ts'

export type ExerciseState = 'new' | 'started' | 'finished'

export interface Status {
  id: string
  title: string
  description?: string
  state: ExerciseState
  stopsDone: number
  stopsTotal: number
  /** Time left now, and the time the whole Exercise takes. */
  left: TimeLeft
  whole: TimeLeft
  /** ISO time of the latest saved Response, or null. */
  lastWorked: string | null
  /** Where Continue resumes: the Step's name, with its Item for a Step inside a Loop. */
  resumeAt: string | null
  anyWritten: boolean
}

export function statusOf(def: ExerciseDefinition, data: ExerciseData): Status {
  const flat = flattenSteps(def, data)
  const stops = trailStops(flat, data)
  const times = Object.values(data.responses).map((r) => r.updatedAt).filter(Boolean).sort()
  const touched =
    times.length > 0 ||
    Object.keys(data.items).length > 0 ||
    Object.keys(data.seen).length > 0 ||
    Object.keys(data.skipped).length > 0
  const finished = flat.length > 0 && flat.every((f) => isDone(f, data))
  const key = resumeKey(def, data)
  const at = key ? flat.find((f) => f.key === key) : undefined
  return {
    id: def.id,
    title: def.title,
    description: def.description,
    state: finished ? 'finished' : touched ? 'started' : 'new',
    stopsDone: stops.filter((s) => s.state === 'done').length,
    stopsTotal: stops.length,
    left: timeLeft(def, data),
    whole: timeLeft(def, emptyData(def.id)),
    lastWorked: times.length ? times[times.length - 1] : null,
    resumeAt: at ? (at.item ? `${at.item.title}: ${at.step.title}` : at.step.title) : null,
    anyWritten: Object.values(data.responses).some((r) => r.text.trim() !== ''),
  }
}

const SUGGESTED = ['present-faults', 'future-authoring', 'present-virtues', 'past-authoring']
const PAST_FIRST = ['past-authoring', 'present-faults', 'future-authoring', 'present-virtues']

/** The suggested order of the four Exercises (a suggestion, never a lock); any others follow. */
export function pathOrder<T extends { id: string }>(items: T[], pastFirst: boolean): T[] {
  const rank = (id: string) => {
    const i = (pastFirst ? PAST_FIRST : SUGGESTED).indexOf(id)
    return i === -1 ? 99 : i
  }
  return items.map((x, n) => ({ x, n })).sort((a, b) => rank(a.x.id) - rank(b.x.id) || a.n - b.n).map((o) => o.x)
}

export type NextThing =
  | { kind: 'continue'; status: Status }
  | { kind: 'begin'; status: Status }
  | { kind: 'look-back' }

/** The most recently worked Exercise in progress; else the first one not started; else look back. */
export function chooseNext(statuses: Status[]): NextThing {
  const started = statuses.filter((s) => s.state === 'started').sort((a, b) => (b.lastWorked ?? '').localeCompare(a.lastWorked ?? ''))
  if (started[0]) return { kind: 'continue', status: started[0] }
  const fresh = statuses.find((s) => s.state === 'new')
  return fresh ? { kind: 'begin', status: fresh } : { kind: 'look-back' }
}
