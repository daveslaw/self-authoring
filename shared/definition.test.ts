import { describe, expect, it } from 'vitest'
import { activeItems, findStep, locateSteps, normalizeData, orderedItems, emptyData } from './definition.ts'
import type { ExerciseDefinition } from './types.ts'

const def: ExerciseDefinition = {
  id: 'x',
  title: 'X',
  stages: [
    {
      id: 's',
      title: 'S',
      steps: [
        { id: 'goals', kind: 'list', title: 'Goals', question: 'q', itemName: { singular: 'goal', plural: 'goals' }, min: 1, max: 3 },
        { id: 'rank', kind: 'order', title: 'Rank', question: 'q', of: 'goals' },
        { id: 'plan', kind: 'loop', over: 'rank', steps: [{ id: 'why', kind: 'write', title: 'Why', question: 'q' }] },
      ],
    },
  ],
}

describe('definition helpers', () => {
  it('locates Steps inside and outside Loops', () => {
    expect(locateSteps(def).map((l) => [l.step.id, l.loop?.id])).toEqual([
      ['goals', undefined],
      ['rank', undefined],
      ['why', 'plan'],
    ])
    expect(findStep(def, 'why')?.loop?.over).toBe('rank')
    expect(findStep(def, 'nope')).toBeUndefined()
  })

  it('keeps only Items that are not set aside and have a title', () => {
    const d = { ...emptyData('x'), items: { goals: [
      { id: 'a', title: 'A' }, { id: 'b', title: '  ' }, { id: 'c', title: 'C', setAside: true }, { id: 'd', title: 'D' },
    ] } }
    expect(activeItems(d, 'goals').map((i) => i.id)).toEqual(['a', 'd'])
  })

  it('orders Items by the saved order, then appends the rest, ignoring removed ones', () => {
    const d = { ...emptyData('x'),
      items: { goals: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }, { id: 'c', title: 'C' }, { id: 'd', title: 'D', setAside: true }] },
      order: { rank: ['c', 'd', 'a'] } }
    expect(orderedItems(def, d, 'rank').map((i) => i.id)).toEqual(['c', 'a', 'b'])
    expect(orderedItems(def, emptyData('x'), 'rank')).toEqual([])
  })

  it('fills in fields missing from older files', () => {
    expect(normalizeData({ exerciseId: 'x', responses: { a: { text: 't', updatedAt: '' } } } as never, 'x')).toMatchObject({
      version: 1, items: {}, order: {}, seen: {}, skipped: {}, responses: { a: { text: 't' } },
    })
  })
})
