import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { InvalidError, Store } from './store.ts'

const definition = {
  id: 'demo',
  title: 'Demo',
  stages: [
    {
      id: 's',
      title: 'S',
      steps: [
        { id: 'intro', kind: 'guide', title: 'Intro', heading: 'Hi', paragraphs: ['x'] },
        { id: 'goals', kind: 'list', title: 'Goals', question: 'q', itemName: { singular: 'goal', plural: 'goals' }, min: 2, max: 3 },
        { id: 'rank', kind: 'order', title: 'Rank', question: 'q', of: 'goals' },
        { id: 'plan', kind: 'loop', over: 'rank', steps: [{ id: 'why', kind: 'write', title: 'Why', question: 'q' }] },
        { id: 'plain', kind: 'write', title: 'Plain', question: 'q' },
      ],
    },
  ],
}
const A = 'aaaaaaaa-1111'
const B = 'bbbbbbbb-2222'
const C = 'cccccccc-3333'

let root: string
let store: Store
beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), 'sa-l-'))
  await mkdir(path.join(root, 'content'))
  await writeFile(path.join(root, 'content', 'demo.json'), JSON.stringify(definition))
  store = new Store({ dataDir: path.join(root, 'data'), contentDir: path.join(root, 'content') })
})
afterEach(() => rm(root, { recursive: true, force: true }))

const items = (...ids: string[]) => ids.map((id) => ({ id, title: `Goal ${id}` }))

describe('List, Order and Guide steps', () => {
  it('saves and returns the Items of a List step', async () => {
    const data = await store.saveItems('demo', 'goals', items(A, B))
    expect(data.items.goals.map((i) => i.id)).toEqual([A, B])
    expect((await store.loadExercise('demo')).data.items.goals).toHaveLength(2)
  })

  it('enforces the maximum number of Items but lets set-aside ones sit beyond it', async () => {
    await expect(store.saveItems('demo', 'goals', items(A, B, C, 'dddddddd-4444'))).rejects.toBeInstanceOf(InvalidError)
    const aside = [...items(A, B, C), { id: 'dddddddd-4444', title: 'Old', setAside: true }]
    await expect(store.saveItems('demo', 'goals', aside)).resolves.toBeTruthy()
  })

  it('rejects bad item lists', async () => {
    await expect(store.saveItems('demo', 'plain', items(A))).rejects.toBeInstanceOf(InvalidError)
    await expect(store.saveItems('demo', 'goals', [{ id: 'x', title: 't' }])).rejects.toBeInstanceOf(InvalidError)
    await expect(store.saveItems('demo', 'goals', [...items(A), ...items(A)])).rejects.toBeInstanceOf(InvalidError)
  })

  it('saves Loop Responses per Item and refuses unknown Items', async () => {
    await store.saveItems('demo', 'goals', items(A, B))
    await store.saveResponse('demo', `why@${A}`, 'because')
    expect((await store.loadExercise('demo')).data.responses[`why@${A}`].text).toBe('because')
    await expect(store.saveResponse('demo', `why@${C}`, 'x')).rejects.toBeInstanceOf(InvalidError)
    await expect(store.saveResponse('demo', 'why', 'x')).rejects.toBeInstanceOf(InvalidError)
    await expect(store.saveResponse('demo', `plain@${A}`, 'x')).rejects.toBeInstanceOf(InvalidError)
  })

  it('keeps Responses when an Item is set aside, and restores them when it returns', async () => {
    await store.saveItems('demo', 'goals', items(A, B))
    await store.saveResponse('demo', `why@${A}`, 'because')
    await store.saveItems('demo', 'goals', [{ id: A, title: `Goal ${A}`, setAside: true }, ...items(B)])
    expect((await store.loadExercise('demo')).data.responses[`why@${A}`].text).toBe('because')
    await store.saveItems('demo', 'goals', items(A, B))
    expect((await store.loadExercise('demo')).data.responses[`why@${A}`].text).toBe('because')
  })

  it('deletes an Item\'s Responses and its place in the order only when the Item is deleted', async () => {
    await store.saveItems('demo', 'goals', items(A, B))
    await store.saveOrder('demo', 'rank', [B, A])
    await store.saveResponse('demo', `why@${A}`, 'because')
    const data = await store.saveItems('demo', 'goals', items(B))
    expect(data.responses[`why@${A}`]).toBeUndefined()
    expect(data.order.rank).toEqual([B])
  })

  it('saves an order of known Items only', async () => {
    await store.saveItems('demo', 'goals', items(A, B))
    expect((await store.saveOrder('demo', 'rank', [B, A])).order.rank).toEqual([B, A])
    await expect(store.saveOrder('demo', 'rank', [C])).rejects.toBeInstanceOf(InvalidError)
    await expect(store.saveOrder('demo', 'rank', [A, A])).rejects.toBeInstanceOf(InvalidError)
    await expect(store.saveOrder('demo', 'goals', [A])).rejects.toBeInstanceOf(InvalidError)
  })

  it('marks Guide steps as seen', async () => {
    expect((await store.markSeen('demo', 'intro')).seen).toEqual({ intro: true })
    await expect(store.markSeen('demo', 'plain')).rejects.toBeInstanceOf(InvalidError)
  })

  it('records skipped stops, including Loop stops, and clears them when an Item is deleted', async () => {
    await store.saveItems('demo', 'goals', items(A, B))
    expect((await store.markSkipped('demo', 'plain')).skipped).toEqual({ plain: true })
    expect((await store.markSkipped('demo', `why@${A}`)).skipped[`why@${A}`]).toBe(true)
    expect((await store.saveItems('demo', 'goals', items(B))).skipped[`why@${A}`]).toBeUndefined()
    await expect(store.markSkipped('demo', 'intro')).rejects.toBeInstanceOf(InvalidError)
    await expect(store.markSkipped('demo', `why@${C}`)).rejects.toBeInstanceOf(InvalidError)
    await expect(store.markSkipped('demo', 'nope')).rejects.toBeInstanceOf(InvalidError)
  })
})
