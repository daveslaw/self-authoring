import { describe, expect, it } from 'vitest'
import { emptyData } from '../shared/definition.ts'
import type { ExerciseDefinition } from '../shared/types.ts'
import { earlierVersions, firstLine, pickRevisit, searchWriting, writtenEntries } from './reading.ts'

const def: ExerciseDefinition = {
  id: 'x',
  title: 'X',
  stages: [
    {
      id: 's',
      title: 'S',
      steps: [
        { id: 'one', kind: 'write', title: 'One', question: 'q' },
        { id: 'goals', kind: 'list', title: 'Goals', question: 'q', itemName: { singular: 'goal', plural: 'goals' }, min: 1, max: 3 },
        { id: 'rank', kind: 'order', title: 'Rank', question: 'q', of: 'goals' },
        { id: 'plan', kind: 'loop', over: 'rank', steps: [{ id: 'why', kind: 'write', title: 'Why', question: 'q' }] },
      ],
    },
  ],
}
const data = {
  ...emptyData('x'),
  items: { goals: [{ id: 'g1', title: 'Learn piano', text: 'daily' }] },
  responses: {
    one: { text: 'A long quiet morning by the sea', updatedAt: '' },
    'why@g1': { text: 'Music matters to me', updatedAt: '' },
  },
}

describe('reading', () => {
  it('lists written Responses with their source', () => {
    const w = writtenEntries(def, data)
    expect(w.map((x) => x.key)).toEqual(['one', 'why@g1'])
    expect(w[1].item?.title).toBe('Learn piano')
  })

  it('searches Responses and Items, ignoring case', () => {
    const hits = searchWriting(def, data, 'MUSIC')
    expect(hits).toHaveLength(1)
    expect(hits[0].snippet.match).toBe('Music')
    expect(searchWriting(def, data, 'piano')[0].item?.id).toBe('g1')
    expect(searchWriting(def, data, '  ')).toEqual([])
  })

  it('shows earlier versions newest first, leaving out the current text', () => {
    const rec = { text: 'c', updatedAt: '', versions: [{ text: 'a', savedAt: '1' }, { text: 'b', savedAt: '2' }, { text: 'c', savedAt: '3' }] }
    expect(earlierVersions(rec).map((v) => v.version.text)).toEqual(['b', 'a'])
    expect(earlierVersions(undefined)).toEqual([])
  })

  it('picks something to revisit, a different one the next time', () => {
    const w = writtenEntries(def, data)
    expect(pickRevisit(w, 'one', () => 0)?.key).toBe('why@g1')
    expect(pickRevisit([])).toBeNull()
  })

  it('shortens a first line', () => {
    expect(firstLine('hello\nworld')).toBe('hello')
    expect(firstLine('x'.repeat(200), 10)).toBe('xxxxxxxxxx…')
  })
})
