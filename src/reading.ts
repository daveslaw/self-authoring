import { loopItems, loopSource, type Placed } from '../shared/definition.ts'
import type { ExerciseData, ExerciseDefinition, Item, LoopDefinition, ResponseRecord, ResponseVersion } from '../shared/types.ts'
import { flattenSteps } from '../shared/flatten.ts'

/** One written Response with where it came from. */
export interface Written {
  key: string
  text: string
  stepTitle: string
  stageTitle: string
  /** Set for Responses inside a Loop. */
  item?: Item
  itemName?: string
}

export const sourceLabel = (w: Written) =>
  w.item ? `${w.itemName ? w.itemName.charAt(0).toUpperCase() + w.itemName.slice(1) : 'Item'}: ${w.item.title} · ${w.stepTitle}` : w.stepTitle

/** Every Response that has text, in Exercise order. */
export function writtenEntries(def: ExerciseDefinition, data: ExerciseData): Written[] {
  return flattenSteps(def, data).flatMap((f) => {
    const text = data.responses[f.key]?.text ?? ''
    if (f.step.kind !== 'write' || text.trim() === '') return []
    return [{ key: f.key, text, stepTitle: f.step.title, stageTitle: f.stage.title, item: f.item, itemName: f.loop?.itemName }]
  })
}

export interface Hit {
  written?: Written
  item?: Item
  itemName?: string
  /** Text around the first match, split so the match can be highlighted. */
  snippet: { before: string; match: string; after: string }
}

const split = (text: string, at: number, length: number, radius = 70) => {
  const from = Math.max(0, at - radius)
  const to = Math.min(text.length, at + length + radius)
  return {
    before: (from > 0 ? '…' : '') + text.slice(from, at).replace(/\s+/g, ' '),
    match: text.slice(at, at + length),
    after: text.slice(at + length, to).replace(/\s+/g, ' ') + (to < text.length ? '…' : ''),
  }
}

/** Case-insensitive search across all your writing and your Items' titles and descriptions. */
export function searchWriting(def: ExerciseDefinition, data: ExerciseData, query: string): Hit[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const hits: Hit[] = []
  for (const w of writtenEntries(def, data)) {
    const at = w.text.toLowerCase().indexOf(q)
    if (at >= 0) hits.push({ written: w, snippet: split(w.text, at, q.length) })
  }
  const seen = new Set<string>()
  for (const group of loopGroups(def, data)) {
    for (const item of group.items) {
      if (seen.has(item.id)) continue
      const hay = `${item.title}\n${item.text ?? ''}`
      const at = hay.toLowerCase().indexOf(q)
      if (at >= 0) {
        seen.add(item.id)
        hits.push({ item, itemName: group.itemName, snippet: split(hay, at, q.length) })
      }
    }
  }
  return hits
}

export interface LoopGroup {
  loop: LoopDefinition
  itemName: string
  /** The List or Pick step the Items come from, so you can change them there. */
  sourceStepId: string
  /** The Items the Loop runs over, in your chosen order, each with the Item it belongs to (an experience's epoch). */
  placed: Placed[]
  items: Item[]
}

/** Each Loop with the Items it runs over. */
export function loopGroups(def: ExerciseDefinition, data: ExerciseData): LoopGroup[] {
  const groups: LoopGroup[] = []
  for (const stage of def.stages) {
    for (const entry of stage.steps) {
      if (entry.kind !== 'loop') continue
      const source = loopSource(def, entry)
      const placed = loopItems(def, data, entry)
      groups.push({ loop: entry, itemName: source?.itemName ?? 'item', sourceStepId: source?.step.id ?? '', placed, items: placed.map((p) => p.item) })
    }
  }
  return groups
}

/** The first thing you wrote about an Item, in any Loop. */
export function firstWrittenAbout(data: ExerciseData, itemId: string): string | undefined {
  const key = Object.keys(data.responses).find((k) => k.endsWith(`@${itemId}`) && data.responses[k].text.trim() !== '')
  return key ? data.responses[key].text : undefined
}

/** The first line you wrote, trimmed for a list. */
export function firstLine(text: string, max = 110): string {
  const line = text.trim().split(/\n/)[0] ?? ''
  return line.length > max ? `${line.slice(0, max).trimEnd()}…` : line
}

/** Earlier versions worth showing: newest first, leaving out the text that is current. */
export function earlierVersions(record: ResponseRecord | undefined): { version: ResponseVersion; index: number }[] {
  const versions = record?.versions ?? []
  return versions
    .map((version, index) => ({ version, index }))
    .filter(({ version }) => version.text !== record?.text)
    .reverse()
}

/** A random Response worth rereading (not a few words), different from `not` where possible. */
export function pickRevisit(entries: Written[], not?: string, random = Math.random): Written | null {
  const good = entries.filter((e) => e.text.trim().length >= 40)
  const pool = good.length ? good : entries
  const others = pool.filter((e) => e.key !== not)
  const from = others.length ? others : pool
  return from.length ? from[Math.floor(random() * from.length)] : null
}
