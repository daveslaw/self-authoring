import { promises as fs } from 'node:fs'
import path from 'node:path'
import type {
  ExerciseData,
  ExerciseDefinition,
  ExercisePayload,
  ExerciseSummary,
  ResponseRecord,
} from '../shared/types.ts'

export class NotFoundError extends Error {}
export class InvalidError extends Error {}

const ID = /^[a-z0-9][a-z0-9-]*$/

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
      out.push({ id: def.id, title: def.title })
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

  async loadExercise(id: string): Promise<ExercisePayload> {
    const definition = await this.loadDefinition(id)
    return { definition, data: await this.readData(id) }
  }

  /** Saves one Response. Saves for the same Exercise run one at a time, in order. */
  saveResponse(id: string, stepId: string, text: string): Promise<ResponseRecord> {
    const prev = this.queues.get(id) ?? Promise.resolve()
    const run = prev.catch(() => undefined).then(() => this.doSave(id, stepId, text))
    this.queues.set(id, run)
    return run
  }

  private async doSave(id: string, stepId: string, text: string): Promise<ResponseRecord> {
    const definition = await this.loadDefinition(id)
    const known = definition.stages.some((s) => s.steps.some((st) => st.id === stepId))
    if (!known) throw new InvalidError(`No step "${stepId}" in ${id}`)
    if (typeof text !== 'string') throw new InvalidError('text must be a string')

    await this.snapshotOncePerDay()
    const data = await this.readData(id)
    const record: ResponseRecord = { text, updatedAt: this.now().toISOString() }
    data.responses[stepId] = record
    await this.writeFileSafely(this.dataFile(id), JSON.stringify(data, null, 2))
    return record
  }

  private dataFile(id: string) {
    return path.join(this.opts.dataDir, `${id}.json`)
  }

  private async readData(id: string): Promise<ExerciseData> {
    try {
      return JSON.parse(await fs.readFile(this.dataFile(id), 'utf8')) as ExerciseData
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
        return { version: 1, exerciseId: id, responses: {} }
      }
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

function localDate(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
