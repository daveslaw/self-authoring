import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from './app.ts'
import { InvalidError, Store } from './store.ts'

const definition = {
  id: 'demo',
  title: 'Demo',
  stages: [
    {
      id: 's',
      title: 'S',
      steps: [
        { id: 'goals', kind: 'list', title: 'Goals', question: 'q', itemName: { singular: 'goal', plural: 'goals' }, min: 1, max: 3 },
        { id: 'rank', kind: 'order', title: 'Rank', question: 'q', of: 'goals' },
        { id: 'plan', kind: 'loop', over: 'rank', steps: [{ id: 'why', kind: 'write', title: 'Why', question: 'q' }] },
        { id: 'plain', kind: 'write', title: 'Plain', question: 'q' },
      ],
    },
  ],
}
const A = 'aaaaaaaa-1111'

let root: string
let store: Store
beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), 'sa-v-'))
  await mkdir(path.join(root, 'content'))
  await writeFile(path.join(root, 'content', 'demo.json'), JSON.stringify(definition))
  store = new Store({ dataDir: path.join(root, 'data'), contentDir: path.join(root, 'content') })
})
afterEach(() => rm(root, { recursive: true, force: true }))

const texts = async (key = 'plain') => (await store.loadExercise('demo')).data.responses[key]?.versions?.map((v) => v.text)

describe('earlier versions', () => {
  it('keeps nothing until you leave a Step, then keeps the text only if it changed', async () => {
    await store.saveResponse('demo', 'plain', 'one')
    await store.saveResponse('demo', 'plain', 'one two')
    expect(await texts()).toBeUndefined()
    await store.checkpointResponse('demo', 'plain')
    expect(await texts()).toEqual(['one two'])
    await store.checkpointResponse('demo', 'plain')
    expect(await texts()).toEqual(['one two'])
    await store.saveResponse('demo', 'plain', 'three')
    await store.checkpointResponse('demo', 'plain')
    expect(await texts()).toEqual(['one two', 'three'])
  })

  it('keeps versions when later saves replace the text, and when the exit save asks for it', async () => {
    await store.saveResponse('demo', 'plain', 'a', true)
    await store.saveResponse('demo', 'plain', 'ab')
    expect(await texts()).toEqual(['a'])
    await store.saveResponse('demo', 'plain', 'abc', true)
    expect(await texts()).toEqual(['a', 'abc'])
  })

  it('restores a version and keeps the text it replaced', async () => {
    await store.saveResponse('demo', 'plain', 'first', true)
    await store.saveResponse('demo', 'plain', 'second')
    const rec = await store.restoreResponse('demo', 'plain', 0)
    expect(rec.text).toBe('first')
    expect(rec.versions?.map((v) => v.text)).toEqual(['first', 'second'])
    await expect(store.restoreResponse('demo', 'plain', 9)).rejects.toBeInstanceOf(InvalidError)
  })

  it('works for Responses inside a Loop and never keeps empty text', async () => {
    await store.saveItems('demo', 'goals', [{ id: A, title: 'G' }])
    await store.saveResponse('demo', `why@${A}`, '  ', true)
    expect(await texts(`why@${A}`)).toBeUndefined()
    await store.saveResponse('demo', `why@${A}`, 'because', true)
    expect(await texts(`why@${A}`)).toEqual(['because'])
    await expect(store.checkpointResponse('demo', 'why@nope-nope-nope')).rejects.toBeInstanceOf(InvalidError)
  })
})

describe('Markdown export', () => {
  it('writes your Items in order with their Responses', async () => {
    const B = 'bbbbbbbb-2222'
    await store.saveItems('demo', 'goals', [
      { id: A, title: 'Learn piano', text: 'Daily practice' },
      { id: B, title: 'Run' },
    ])
    await store.saveOrder('demo', 'rank', [B, A])
    await store.saveResponse('demo', `why@${A}`, 'I love music')
    await store.saveResponse('demo', 'plain', 'Plain words')
    const md = await store.exportMarkdown('demo')
    expect(md.startsWith('# Demo\n')).toBe(true)
    expect(md.indexOf('Goal 1: Run')).toBeLessThan(md.indexOf('Goal 2: Learn piano'))
    expect(md).toContain('> Daily practice')
    expect(md).toContain('I love music')
    expect(md).toContain('Plain words')
    expect(md).toContain('_Not written yet._')
  })

  it('is served as a download', async () => {
    const app = createApp(store)
    const res = await app.request('/api/exercises/demo/export.md', { headers: { host: '127.0.0.1:4173' } })
    expect(res.status).toBe(200)
    expect(res.headers.get('content-disposition')).toContain('demo.md')
    expect(await res.text()).toContain('# Demo')
  })

  it('serves checkpoint and restore over the API', async () => {
    const app = createApp(store)
    const h = { host: '127.0.0.1:4173', 'content-type': 'application/json' }
    await app.request('/api/exercises/demo/responses/plain', { method: 'PUT', headers: h, body: JSON.stringify({ text: 'x' }) })
    const cp = await app.request('/api/exercises/demo/responses/plain/checkpoint', { method: 'PUT', headers: { host: h.host } })
    expect((await cp.json()).versions).toHaveLength(1)
    const bad = await app.request('/api/exercises/demo/responses/plain/restore', { method: 'PUT', headers: h, body: JSON.stringify({ index: 5 }) })
    expect(bad.status).toBe(400)
  })
})

describe('settings', () => {
  it('start at defaults, save a reminder, and refuse bad ones', async () => {
    expect(await store.loadSettings()).toEqual({ pastFirst: false, reminder: null })
    const saved = await store.saveSettings({ pastFirst: true, reminder: { days: [3, 1, 1], time: '09:30' } })
    expect(saved).toEqual({ pastFirst: true, reminder: { days: [1, 3], time: '09:30' } })
    expect(await store.loadSettings()).toEqual(saved)
    expect(() => store.saveSettings({ pastFirst: true, reminder: { days: [9], time: '09:30' } })).toThrow(InvalidError)
    expect(() => store.saveSettings({ pastFirst: true, reminder: { days: [1], time: '25:00' } })).toThrow(InvalidError)
    expect(() => store.saveSettings({})).toThrow(InvalidError)
  })
})
