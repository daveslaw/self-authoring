import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flattenSteps } from '../shared/flatten.ts'
import { toMarkdown } from '../shared/markdown.ts'
import { InvalidError, Store } from './store.ts'

const write = (id: string, title = id) => ({ id, kind: 'write', title, question: 'q' })
const noun = (singular: string, plural: string) => ({ singular, plural })

/** A small Past-like Exercise (epochs, experiences made inside a Loop, critical Pick) and a Faults-like one (Catalog picks). */
const past = {
  id: 'past',
  title: 'Past',
  stages: [
    { id: 'e', title: 'Epochs', steps: [{ id: 'epochs', kind: 'list', title: 'Epochs', question: 'q', itemName: noun('epoch', 'epochs'), min: 1, max: 3, withText: true }] },
    {
      id: 'x',
      title: 'Experiences',
      steps: [{ id: 'per-epoch', kind: 'loop', over: 'epochs', steps: [{ id: 'exps', kind: 'list', title: 'Experiences', question: 'q', itemName: noun('experience', 'experiences'), min: 1, max: 3 }] }],
    },
    { id: 'a', title: 'Effects', steps: [{ id: 'effects', kind: 'loop', over: 'exps', steps: [write('effect', 'Effect')] }] },
    {
      id: 'c',
      title: 'Critical',
      steps: [
        { id: 'critical', kind: 'pick', title: 'Critical', question: 'q', itemName: noun('experience', 'experiences'), min: 1, max: 2, from: ['exps'] },
        { id: 'deep', kind: 'loop', over: 'critical', steps: [write('analysis', 'Analysis')] },
      ],
    },
  ],
}
const faults = {
  id: 'faults',
  title: 'Faults',
  stages: [
    {
      id: 's',
      title: 'S',
      steps: [
        { id: 'trait-a', kind: 'pick', title: 'Trait A', question: 'q', itemName: noun('fault', 'faults'), min: 1, max: 2, allowOwn: true, catalog: [{ id: 'fault-a-001', title: 'Talks too loudly' }, { id: 'fault-a-002', title: 'Overspends' }, { id: 'fault-a-003', title: 'Exaggerates' }] },
        { id: 'final', kind: 'pick', title: 'Final', question: 'q', itemName: noun('fault', 'faults'), min: 1, max: 2, from: ['trait-a'] },
        { id: 'rank', kind: 'order', title: 'Rank', question: 'q', of: 'final' },
        { id: 'each', kind: 'loop', over: 'rank', steps: [write('story', 'Story')] },
      ],
    },
  ],
}
const [E1, E2] = ['eeeeeeee-0001', 'eeeeeeee-0002']
const [X1, X2, X3] = ['xxxxxxxx-0001', 'xxxxxxxx-0002', 'xxxxxxxx-0003']

let root: string
let store: Store
beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), 'sa-p-'))
  await mkdir(path.join(root, 'content'))
  await writeFile(path.join(root, 'content', 'past.json'), JSON.stringify(past))
  await writeFile(path.join(root, 'content', 'faults.json'), JSON.stringify(faults))
  store = new Store({ dataDir: path.join(root, 'data'), contentDir: path.join(root, 'content') })
})
afterEach(() => rm(root, { recursive: true, force: true }))

const keys = async (id: string) => {
  const { definition, data } = await store.loadExercise(id)
  return flattenSteps(definition, data).map((f) => f.key)
}

describe('Items that belong to an Item (Past-like)', () => {
  beforeEach(async () => {
    await store.saveItems('past', 'epochs', [{ id: E1, title: 'Childhood', text: '0–10' }, { id: E2, title: 'Teens' }])
  })

  it('runs a List inside a Loop once per parent, and a Loop over all the children parent by parent', async () => {
    expect(await keys('past')).toEqual(expect.arrayContaining([`exps@${E1}`, `exps@${E2}`]))
    await store.saveItems('past', `exps@${E2}`, [{ id: X3, title: 'First job' }])
    await store.saveItems('past', `exps@${E1}`, [{ id: X1, title: 'Moved house' }, { id: X2, title: 'School' }])
    expect((await keys('past')).filter((k) => k.startsWith('effect@'))).toEqual([`effect@${X1}`, `effect@${X2}`, `effect@${X3}`])
    const { definition, data } = await store.loadExercise('past')
    const f = flattenSteps(definition, data).find((x) => x.key === `effect@${X3}`)!
    expect(f.parent?.title).toBe('Teens')
    expect(f.loop?.itemName).toBe('experience')
  })

  it('refuses Items for a parent that does not exist, and Responses for Items it does not run over', async () => {
    await expect(store.saveItems('past', 'exps@nobody-nobody', [])).rejects.toBeInstanceOf(InvalidError)
    await expect(store.saveItems('past', 'exps', [])).rejects.toBeInstanceOf(InvalidError)
    await expect(store.saveResponse('past', `effect@${X1}`, 'x')).rejects.toBeInstanceOf(InvalidError)
  })

  it('deleting an epoch removes its experiences, their writing and their place in picks', async () => {
    await store.saveItems('past', `exps@${E1}`, [{ id: X1, title: 'Moved house' }])
    await store.saveItems('past', `exps@${E2}`, [{ id: X3, title: 'First job' }])
    await store.saveItems('past', 'critical', [{ id: X1, title: 'Moved house' }, { id: X3, title: 'First job' }])
    await store.saveResponse('past', `effect@${X1}`, 'It changed me')
    await store.saveResponse('past', `analysis@${X1}`, 'More')
    const data = await store.saveItems('past', 'epochs', [{ id: E2, title: 'Teens' }])
    expect(Object.keys(data.responses)).toEqual([])
    expect(data.items[`exps@${E1}`]).toBeUndefined()
    expect(data.items.critical.map((i) => i.id)).toEqual([X3])
  })

  it('picks from the experiences, then loops over the picks', async () => {
    await store.saveItems('past', `exps@${E1}`, [{ id: X1, title: 'Moved house' }, { id: X2, title: 'School' }])
    await store.saveItems('past', 'critical', [{ id: X2, title: 'School' }])
    expect((await keys('past')).filter((k) => k.startsWith('analysis@'))).toEqual([`analysis@${X2}`])
    await expect(store.saveItems('past', 'critical', [{ id: 'zzzzzzzz-9999', title: 'Invented' }])).rejects.toBeInstanceOf(InvalidError)
    await expect(
      store.saveItems('past', 'critical', [{ id: X1, title: 'a' }, { id: X2, title: 'b' }, { id: E1, title: 'c' }]),
    ).rejects.toBeInstanceOf(InvalidError)
  })

  it('exports epochs with their experiences', async () => {
    await store.saveItems('past', `exps@${E1}`, [{ id: X1, title: 'Moved house', text: 'Age six' }])
    await store.saveResponse('past', `effect@${X1}`, 'It changed me')
    const md = await store.exportMarkdown('past')
    expect(md).toContain('### Epoch 1: Childhood')
    expect(md).toContain('- Moved house: Age six')
    expect(md).toContain('### Experience 1: Moved house (Childhood)')
    expect(md).toContain('It changed me')
  })
})

describe('Pick from a Catalog (Faults-like)', () => {
  it('keeps the Catalog id, enforces the maximum, and accepts an entry of your own', async () => {
    await store.saveItems('faults', 'trait-a', [{ id: 'fault-a-001', title: 'Talks too loudly' }, { id: 'ownown-0000001', title: 'My own' }])
    await expect(
      store.saveItems('faults', 'trait-a', [{ id: 'fault-a-001', title: 'a' }, { id: 'fault-a-002', title: 'b' }, { id: 'fault-a-003', title: 'c' }]),
    ).rejects.toBeInstanceOf(InvalidError)
  })

  it('a later Pick may only choose from earlier picks, and the Loop follows your order', async () => {
    await store.saveItems('faults', 'trait-a', [{ id: 'fault-a-001', title: 'Talks too loudly' }, { id: 'fault-a-002', title: 'Overspends' }])
    await expect(store.saveItems('faults', 'final', [{ id: 'fault-a-003', title: 'Exaggerates' }])).rejects.toBeInstanceOf(InvalidError)
    await store.saveItems('faults', 'final', [{ id: 'fault-a-001', title: 'Talks too loudly' }, { id: 'fault-a-002', title: 'Overspends' }])
    await store.saveOrder('faults', 'rank', ['fault-a-002', 'fault-a-001'])
    expect((await keys('faults')).filter((k) => k.startsWith('story@'))).toEqual(['story@fault-a-002', 'story@fault-a-001'])
  })

  it('setting a pick aside keeps the writing about it', async () => {
    await store.saveItems('faults', 'trait-a', [{ id: 'fault-a-001', title: 'Talks too loudly' }])
    await store.saveItems('faults', 'final', [{ id: 'fault-a-001', title: 'Talks too loudly' }])
    await store.saveResponse('faults', 'story@fault-a-001', 'Once at dinner')
    const data = await store.saveItems('faults', 'final', [{ id: 'fault-a-001', title: 'Talks too loudly', setAside: true }])
    expect(data.responses['story@fault-a-001'].text).toBe('Once at dinner')
    expect((await keys('faults')).some((k) => k.startsWith('story@'))).toBe(false)
    const md = toMarkdown((await store.loadExercise('faults')).definition, (await store.loadExercise('faults')).data)
    expect(md).toContain('### Final')
  })
})
