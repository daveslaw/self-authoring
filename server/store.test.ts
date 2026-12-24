import { mkdtemp, mkdir, readFile, readdir, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { InvalidError, NotFoundError, Store } from './store.ts'

const definition = {
  id: 'demo',
  title: 'Demo',
  stages: [
    { id: 's1', title: 'Stage', steps: [{ id: 'a', kind: 'write', title: 'A', question: 'Q?' }] },
  ],
}

let root: string
let dataDir: string
let contentDir: string
let clock: Date
const store = (keep?: number) =>
  new Store({ dataDir, contentDir, keepSnapshots: keep, now: () => clock })

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), 'sa-'))
  dataDir = path.join(root, 'data')
  contentDir = path.join(root, 'content')
  await mkdir(contentDir)
  await writeFile(path.join(contentDir, 'demo.json'), JSON.stringify(definition))
  clock = new Date(2026, 0, 10, 9, 0, 0)
})
afterEach(() => rm(root, { recursive: true, force: true }))

describe('Store', () => {
  it('lists Exercises from the content folder', async () => {
    expect(await store().listExercises()).toEqual([{ id: 'demo', title: 'Demo' }])
  })

  it('returns empty data for an Exercise with nothing written yet', async () => {
    const p = await store().loadExercise('demo')
    expect(p.data).toEqual({ version: 1, exerciseId: 'demo', responses: {}, items: {}, order: {}, seen: {}, skipped: {} })
  })

  it('saves a Response and reads it back', async () => {
    const s = store()
    await s.saveResponse('demo', 'a', 'hello')
    const p = await s.loadExercise('demo')
    expect(p.data.responses.a.text).toBe('hello')
    const onDisk = JSON.parse(await readFile(path.join(dataDir, 'demo.json'), 'utf8'))
    expect(onDisk.responses.a.text).toBe('hello')
  })

  it('leaves no temporary files behind', async () => {
    await store().saveResponse('demo', 'a', 'x')
    const files = await readdir(dataDir)
    expect(files.filter((f) => f.endsWith('.tmp'))).toEqual([])
  })

  it('keeps the last write when saves arrive together', async () => {
    const s = store()
    await Promise.all([1, 2, 3, 4, 5].map((n) => s.saveResponse('demo', 'a', `v${n}`)))
    expect((await s.loadExercise('demo')).data.responses.a.text).toBe('v5')
  })

  it('rejects unknown steps and unsafe ids', async () => {
    const s = store()
    await expect(s.saveResponse('demo', 'nope', 'x')).rejects.toBeInstanceOf(InvalidError)
    await expect(s.loadExercise('../secret')).rejects.toBeInstanceOf(NotFoundError)
    await expect(s.loadExercise('missing')).rejects.toBeInstanceOf(NotFoundError)
  })

  it('takes one snapshot per day holding the state before that day\'s first save', async () => {
    const s = store()
    await s.saveResponse('demo', 'a', 'monday')
    clock = new Date(2026, 0, 11, 9, 0, 0)
    await s.saveResponse('demo', 'a', 'tuesday 1')
    await s.saveResponse('demo', 'a', 'tuesday 2')
    const snaps = await readdir(path.join(dataDir, 'backups'))
    expect(snaps.sort()).toEqual(['2026-01-10', '2026-01-11'])
    const tuesday = JSON.parse(await readFile(path.join(dataDir, 'backups', '2026-01-11', 'demo.json'), 'utf8'))
    expect(tuesday.responses.a.text).toBe('monday')
  })

  it('keeps only the last N snapshots', async () => {
    const s = store(2)
    for (let day = 1; day <= 4; day++) {
      clock = new Date(2026, 0, day, 9)
      await s.saveResponse('demo', 'a', `d${day}`)
    }
    expect((await readdir(path.join(dataDir, 'backups'))).sort()).toEqual(['2026-01-03', '2026-01-04'])
  })
})
