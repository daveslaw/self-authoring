import { promises as fs } from 'node:fs'
import path from 'node:path'
import { activeItems, emptyData, findStep, itemsOfStep, loopItems, normalizeData } from '../shared/definition.ts'
import { toMarkdown } from '../shared/markdown.ts'
import type {
  ExerciseData,
  ExerciseDefinition,
  ExercisePayload,
  ExerciseSummary,
  Item,
  LoopDefinition,
  PickStepDefinition,
  ResponseRecord,
  Settings,
  StepDefinition,
} from '../shared/types.ts'
import { defaultSettings } from '../shared/types.ts'

export class NotFoundError extends Error {}
export class InvalidError extends Error {}

const SETTINGS_FILE = 'app-settings.json'
const ID = /^[a-z0-9][a-z0-9-]*$/
const ITEM_ID = /^[a-z0-9-]{8,40}$/

export interface StoreOptions {
  dataDir: string
  contentDir: string
  /** How many dated snapshots to keep (default 7). */
  keepSnapshots?: number
  now?: () => Date
}

/** Reads Exercise definitions and keeps your Responses safe on disk: one JSON file per Exercise. */
export class Store {
  private queues = new Map<string, Promise<unknown>>()
  private readonly keep: number
  private readonly now: () => Date

  constructor(private readonly opts: StoreOptions) {
    this.keep = opts.keepSnapshots ?? 7
    this.now = opts.now ?? (() => new Date())
  }

  async listExercises(): Promise<ExerciseSummary[]> {
    let names: string[]
    try {
      names = await fs.readdir(this.opts.contentDir)
    } catch {
      return []
    }
    const out: ExerciseSummary[] = []
    for (const name of names.sort()) {
      if (!name.endsWith('.json')) continue
      const id = name.slice(0, -5)
      if (!ID.test(id)) continue
      const def = await this.loadDefinition(id)
      out.push({ id: def.id, title: def.title, ...(def.description ? { description: def.description } : {}) })
    }
    return out
  }

  async loadDefinition(id: string): Promise<ExerciseDefinition> {
    if (!ID.test(id)) throw new NotFoundError(`No exercise "${id}"`)
    let raw: string
    try {
      raw = await fs.readFile(path.join(this.opts.contentDir, `${id}.json`), 'utf8')
    } catch {
      throw new NotFoundError(`No exercise "${id}"`)
    }
    const def = JSON.parse(raw) as ExerciseDefinition
    if (def.id !== id) throw new InvalidError(`Exercise file ${id}.json declares id "${def.id}"`)
    return def
  }

  async loadSettings(): Promise<Settings> {
    try {
      const raw = JSON.parse(await fs.readFile(path.join(this.opts.dataDir, SETTINGS_FILE), 'utf8')) as Partial<Settings>
      return { ...defaultSettings(), ...raw }
    } catch {
      return defaultSettings()
    }
  }

  saveSettings(input: unknown): Promise<Settings> {
    const given = (input ?? {}) as Partial<Settings>
    if (typeof given.pastFirst !== 'boolean') throw new InvalidError('pastFirst must be true or false')
    let reminder: Settings['reminder'] = null
    if (given.reminder) {
      const { days, time } = given.reminder
      const okDays = Array.isArray(days) && days.length > 0 && days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)
      if (!okDays || typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new InvalidError('Bad reminder')
      reminder = { days: [...new Set(days)].sort(), time }
    }
    const settings: Settings = { pastFirst: given.pastFirst, reminder }
    const prev = this.queues.get(SETTINGS_FILE) ?? Promise.resolve()
    const run = prev.catch(() => undefined).then(async () => {
      await this.snapshotOncePerDay()
      await this.writeFileSafely(path.join(this.opts.dataDir, SETTINGS_FILE), JSON.stringify(settings, null, 2))
      return settings
    })
    this.queues.set(SETTINGS_FILE, run)
    return run
  }

  async exportMarkdown(id: string): Promise<string> {
    const { definition, data } = await this.loadExercise(id)
    return toMarkdown(definition, data)
  }

  async loadExercise(id: string): Promise<ExercisePayload> {
    const definition = await this.loadDefinition(id)
    return { definition, data: await this.readData(id) }
  }

  /** Saves one Response. Inside a Loop the key is "stepId@itemId". With checkpoint, also keeps an earlier version. */
  saveResponse(id: string, key: string, text: string, checkpoint = false): Promise<ResponseRecord> {
    return this.mutate(id, (def, data, now) => {
      if (typeof text !== 'string') throw new InvalidError('text must be a string')
      checkResponseKey(def, data, key)
      const record: ResponseRecord = { text, updatedAt: now }
      const versions = data.responses[key]?.versions
      if (versions) record.versions = versions
      if (checkpoint) keepVersion(record)
      data.responses[key] = record
      return record
    })
  }

  /** Called on leaving a Step: keeps the current text as a version if it differs from the last one kept. */
  checkpointResponse(id: string, key: string): Promise<ResponseRecord> {
    return this.mutate(id, (def, data) => {
      checkResponseKey(def, data, key)
      const record = data.responses[key]
      if (!record) throw new InvalidError('Nothing written here yet')
      keepVersion(record)
      return record
    })
  }

  /** Makes an earlier version current. The text it replaces is kept as a version, so nothing is lost. */
  restoreResponse(id: string, key: string, index: number): Promise<ResponseRecord> {
    return this.mutate(id, (def, data, now) => {
      checkResponseKey(def, data, key)
      const record = data.responses[key]
      const chosen = record?.versions?.[index]
      if (!record || !chosen || !Number.isInteger(index)) throw new InvalidError('No such version')
      keepVersion(record)
      const restored = chosen.text
      record.text = restored
      record.updatedAt = now
      return record
    })
  }

  /**
   * Replaces the Items of a List or Pick step (`key` is the step id, or "stepId@parentItemId" for a
   * List inside a Loop). An Item left out is deleted for good together with its Responses and
   * anything that belongs to it; setting an Item aside means sending it with setAside: true.
   */
  saveItems(id: string, key: string, items: Item[]): Promise<ExerciseData> {
    return this.mutate(id, (def, data) => {
      const { step } = checkStopKey(def, data, key, ['list', 'pick'])
      if (!Array.isArray(items)) throw new InvalidError('items must be a list')
      const known = new Set<string>(step.kind === 'pick' ? pickableIds(def, data, step, key) : [])
      const seen = new Set<string>()
      const clean: Item[] = items.map((raw) => {
        if (!raw || typeof raw.id !== 'string' || !ITEM_ID.test(raw.id)) throw new InvalidError('Bad item id')
        if (seen.has(raw.id)) throw new InvalidError('Duplicate item id')
        seen.add(raw.id)
        if (typeof raw.title !== 'string' || raw.title.length > 500) throw new InvalidError('Bad item title')
        if (raw.text !== undefined && (typeof raw.text !== 'string' || raw.text.length > 20000)) throw new InvalidError('Bad item text')
        if (step.kind === 'pick' && !known.has(raw.id) && !step.allowOwn) throw new InvalidError('Not one of the choices')
        const item: Item = { id: raw.id, title: raw.title }
        if (raw.text) item.text = raw.text
        if (raw.setAside) item.setAside = true
        return item
      })
      if (clean.filter((i) => !i.setAside).length > step.max) {
        throw new InvalidError(`At most ${step.max} ${step.itemName.plural}`)
      }
      const removed = (data.items[key] ?? []).filter((i) => !seen.has(i.id)).map((i) => i.id)
      data.items[key] = clean
      for (const gone of removed) purgeItem(data, gone, key)
      return data
    })
  }

  /** Saves the order of an Order step's Items. */
  saveOrder(id: string, stepId: string, order: string[]): Promise<ExerciseData> {
    return this.mutate(id, (def, data) => {
      const step = findStep(def, stepId)?.step
      if (step?.kind !== 'order') throw new InvalidError(`"${stepId}" is not an Order step`)
      if (!Array.isArray(order) || order.some((x) => typeof x !== 'string') || new Set(order).size !== order.length) {
        throw new InvalidError('order must be a list of distinct item ids')
      }
      const allowed = new Set(activeItems(data, step.of).map((i) => i.id))
      if (order.some((x) => !allowed.has(x))) throw new InvalidError('order names an unknown item')
      data.order[stepId] = order
      return data
    })
  }

  /** Records that you have moved past a Guide step. */
  markSeen(id: string, stepId: string): Promise<ExerciseData> {
    return this.mutate(id, (def, data) => {
      if (findStep(def, stepId)?.step.kind !== 'guide') throw new InvalidError(`"${stepId}" is not a Guide step`)
      data.seen[stepId] = true
      return data
    })
  }

  /** Records that you moved past a stop without finishing it (key as for responses). */
  markSkipped(id: string, key: string): Promise<ExerciseData> {
    return this.mutate(id, (def, data) => {
      checkStopKey(def, data, key, ['write', 'list', 'pick', 'order'])
      data.skipped[key] = true
      return data
    })
  }

  /** Load, change and save one Exercise's file. Changes to the same Exercise run one at a time, in order. */
  private mutate<T>(id: string, change: (def: ExerciseDefinition, data: ExerciseData, now: string) => T): Promise<T> {
    const prev = this.queues.get(id) ?? Promise.resolve()
    const run = prev.catch(() => undefined).then(async () => {
      const def = await this.loadDefinition(id)
      const data = await this.readData(id)
      const result = change(def, data, this.now().toISOString())
      await this.snapshotOncePerDay()
      await this.writeFileSafely(this.dataFile(id), JSON.stringify(data, null, 2))
      return result
    })
    this.queues.set(id, run)
    return run
  }

  private dataFile(id: string) {
    return path.join(this.opts.dataDir, `${id}.json`)
  }

  private async readData(id: string): Promise<ExerciseData> {
    try {
      return normalizeData(JSON.parse(await fs.readFile(this.dataFile(id), 'utf8')), id)
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return emptyData(id)
      throw e
    }
  }

  /** Write to a temporary file, then rename over the real one: a crash never leaves half a file. */
  private async writeFileSafely(file: string, contents: string) {
    await fs.mkdir(path.dirname(file), { recursive: true })
    const tmp = `${file}.${process.pid}.tmp`
    await fs.writeFile(tmp, contents, 'utf8')
    for (let attempt = 0; ; attempt++) {
      try {
        await fs.rename(tmp, file)
        return
      } catch (e) {
        const code = (e as NodeJS.ErrnoException).code
        // On Windows an antivirus scan or an open reader can briefly block the rename.
        if (attempt < 5 && (code === 'EPERM' || code === 'EBUSY' || code === 'EACCES')) {
          await new Promise((r) => setTimeout(r, 40 * (attempt + 1)))
          continue
        }
        await fs.rm(tmp, { force: true })
        throw e
      }
    }
  }

  /** The first save each day copies the data files into backups/<date>/; the last N are kept. */
  private async snapshotOncePerDay() {
    const dir = path.join(this.opts.dataDir, 'backups')
    const name = localDate(this.now())
    const target = path.join(dir, name)
    try {
      await fs.access(target)
      return
    } catch {
      /* not yet taken today */
    }
    let files: string[] = []
    try {
      files = (await fs.readdir(this.opts.dataDir)).filter((f) => f.endsWith('.json'))
    } catch {
      /* no data yet: nothing to copy, but still mark the day so later saves don't retry */
    }
    await fs.mkdir(target, { recursive: true })
    for (const f of files) await fs.copyFile(path.join(this.opts.dataDir, f), path.join(target, f))
    const all = (await fs.readdir(dir)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort()
    for (const old of all.slice(0, Math.max(0, all.length - this.keep))) {
      await fs.rm(path.join(dir, old), { recursive: true, force: true })
    }
  }
}

/** Keeps the record's current text as a version unless it is empty or the same as the last one kept. */
function keepVersion(record: ResponseRecord) {
  if (record.text.trim() === '') return
  const versions = (record.versions ??= [])
  if (versions[versions.length - 1]?.text === record.text) return
  versions.push({ text: record.text, savedAt: record.updatedAt })
}

const checkResponseKey = (def: ExerciseDefinition, data: ExerciseData, key: string) => checkStopKey(def, data, key, ['write'])

/**
 * Throws unless the key names a stop of one of the given kinds: a step id, or inside a Loop
 * "stepId@itemId" with an Item the Loop runs over.
 */
function checkStopKey<K extends StepDefinition['kind']>(def: ExerciseDefinition, data: ExerciseData, key: string, kinds: K[]) {
  const [stepId, itemId, ...extra] = key.split('@')
  const found = findStep(def, stepId)
  if (extra.length || !found || !(kinds as string[]).includes(found.step.kind)) throw new InvalidError(`No such step "${key}"`)
  if (found.loop) {
    if (!itemId || !loopItems(def, data, found.loop).some((p) => p.item.id === itemId)) throw new InvalidError(`No Item "${itemId}" for step "${stepId}"`)
  } else if (itemId !== undefined) {
    throw new InvalidError(`Step "${stepId}" is not in a Loop`)
  }
  return found as { step: Extract<StepDefinition, { kind: K }>; loop?: LoopDefinition }
}

/** The ids a Pick step may hold: its Catalog, the Items of the steps it picks from, and what it already holds. */
function pickableIds(def: ExerciseDefinition, data: ExerciseData, step: PickStepDefinition, key: string): string[] {
  return [
    ...(step.catalog ?? []).map((c) => c.id),
    ...(step.from ?? []).flatMap((from) => itemsOfStep(def, data, from).map((p) => p.item.id)),
    ...(data.items[key] ?? []).map((i) => i.id),
  ]
}

/** Removes an Item that was deleted for good: its Responses, its place in orders and picks, and the Items that belong to it. */
function purgeItem(data: ExerciseData, gone: string, keep: string) {
  const suffix = `@${gone}`
  for (const k of Object.keys(data.responses)) if (k.endsWith(suffix)) delete data.responses[k]
  for (const k of Object.keys(data.skipped)) if (k.endsWith(suffix)) delete data.skipped[k]
  for (const [k, ids] of Object.entries(data.order)) data.order[k] = ids.filter((x) => x !== gone)
  for (const [k, list] of Object.entries(data.items)) {
    if (k === keep) continue
    if (k.endsWith(suffix)) {
      delete data.items[k]
      for (const child of list) purgeItem(data, child.id, keep)
    } else if (list.some((i) => i.id === gone)) {
      data.items[k] = list.filter((i) => i.id !== gone)
    }
  }
}

function localDate(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
