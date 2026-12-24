import { describe, expect, it } from 'vitest'
import { emptyData } from '../shared/definition.ts'
import type { ExerciseData, ExerciseDefinition } from '../shared/types.ts'
import { countWords, flattenSteps, formatMinutes, isDone, isSkipped, resumeKey, timeLeft, trailStops } from './engine.ts'

const w = (id: string, suggestedMinutes?: number) => ({ id, kind: 'write' as const, title: id, question: id, suggestedMinutes })
const def: ExerciseDefinition = {
  id: 'x',
  title: 'X',
  stages: [
    {
      id: 's1',
      title: 'One',
      steps: [
        { id: 'intro', kind: 'guide', title: 'Intro', heading: 'h', paragraphs: [] },
        w('a', 2),
        { id: 'goals', kind: 'list', title: 'Goals', question: 'q', itemName: { singular: 'goal', plural: 'goals' }, min: 2, max: 3, suggestedMinutes: 10 },
        { id: 'rank', kind: 'order', title: 'Rank', question: 'q', of: 'goals' },
        { id: 'plan', kind: 'loop', over: 'rank', steps: [w('why', 3), w('how', 2)] },
      ],
    },
    { id: 's2', title: 'Two', steps: [w('last', 1)] },
  ],
}
const withData = (patch: Partial<ExerciseData>): ExerciseData => ({ ...emptyData('x'), ...patch })
const goals = (...ids: string[]) => ids.map((id) => ({ id, title: id.toUpperCase() }))
const text = (...keys: string[]) => Object.fromEntries(keys.map((k) => [k, { text: 't', updatedAt: '' }]))

describe('flattenSteps', () => {
  it('has no Loop stops until Items exist', () => {
    expect(flattenSteps(def, emptyData('x')).map((f) => f.key)).toEqual(['intro', 'a', 'goals', 'rank', 'last'])
  })

  it('runs the Loop Steps for one Item at a time, in the chosen order', () => {
    const data = withData({ items: { goals: goals('g1', 'g2') }, order: { rank: ['g2', 'g1'] } })
    const flat = flattenSteps(def, data)
    expect(flat.map((f) => f.key)).toEqual([
      'intro', 'a', 'goals', 'rank', 'why@g2', 'how@g2', 'why@g1', 'how@g1', 'last',
    ])
    expect(flat[4].loop).toEqual({ position: 0, count: 2, itemName: 'goal' })
    expect(flat[6].item?.title).toBe('G1')
  })

  it('numbers stops within their Stage', () => {
    const flat = flattenSteps(def, withData({ items: { goals: goals('g1') } }))
    const last = flat[flat.length - 1]
    expect([last.index, last.indexInStage, last.stageSize]).toEqual([flat.length - 1, 0, 1])
    expect(flat[0].stageSize).toBe(flat.length - 1)
  })

  it('leaves out Items that are set aside', () => {
    const data = withData({ items: { goals: [...goals('g1'), { id: 'g2', title: 'G2', setAside: true }] } })
    expect(flattenSteps(def, data).filter((f) => f.item).map((f) => f.key)).toEqual(['why@g1', 'how@g1'])
  })
})

describe('isDone and resume', () => {
  const flat = (data: ExerciseData) => flattenSteps(def, data)
  const find = (data: ExerciseData, key: string) => flat(data).find((f) => f.key === key)!

  it('Write: any text; List: the minimum count; Order: saved; Guide: seen', () => {
    const data = withData({
      responses: text('a'),
      items: { goals: goals('g1', 'g2') },
      order: { rank: ['g1', 'g2'] },
      seen: { intro: true },
    })
    for (const key of ['a', 'goals', 'rank', 'intro']) expect(isDone(find(data, key), data)).toBe(true)
    const empty = emptyData('x')
    for (const key of ['a', 'goals', 'rank', 'intro']) expect(isDone(find(empty, key), empty)).toBe(false)
  })

  it('a List below its minimum, or with blank titles, is not Done', () => {
    const data = withData({ items: { goals: [...goals('g1'), { id: 'g2', title: '  ' }] } })
    expect(isDone(find(data, 'goals'), data)).toBe(false)
  })

  it('resumes at the first Step not Done, including Loop stops', () => {
    const base = { responses: text('a'), seen: { intro: true } as Record<string, true> }
    expect(resumeKey(def, withData({}))).toBe('intro')
    expect(resumeKey(def, withData(base))).toBe('goals')
    const listed = withData({ ...base, items: { goals: goals('g1', 'g2') }, order: { rank: ['g2', 'g1'] } })
    expect(resumeKey(def, listed)).toBe('why@g2')
    expect(resumeKey(def, { ...listed, responses: text('a', 'why@g2') })).toBe('how@g2')
  })

  it('returns null when every Step is Done', () => {
    const data = withData({
      responses: text('a', 'last'),
      items: { goals: goals('g1', 'g2') },
      order: { rank: ['g1', 'g2'] },
      seen: { intro: true },
    })
    data.responses = { ...data.responses, ...text('why@g1', 'how@g1', 'why@g2', 'how@g2') }
    expect(resumeKey(def, data)).toBeNull()
  })

  it('counts words', () => {
    expect(countWords('')).toBe(0)
    expect(countWords('  one  two\nthree ')).toBe(3)
  })

  it('skips: a stop you moved past; finishing it clears the skip; resume passes over skipped stops', () => {
    const skipped = withData({ responses: text('a'), seen: { intro: true }, skipped: { goals: true } })
    const goalsStop = flattenSteps(def, skipped).find((f) => f.key === 'goals')!
    expect(isSkipped(goalsStop, skipped)).toBe(true)
    expect(resumeKey(def, skipped)).toBe('rank')
    const finished = { ...skipped, items: { goals: goals('g1', 'g2') } }
    expect(isSkipped(flattenSteps(def, finished).find((f) => f.key === 'goals')!, finished)).toBe(false)
  })

  it('resumes at the first skipped stop when nothing else is left', () => {
    const data = withData({
      responses: text('a', 'last', 'why@g1', 'how@g1'),
      items: { goals: goals('g1', 'g2') }, order: { rank: ['g1', 'g2'] }, seen: { intro: true },
      skipped: { 'why@g2': true, 'how@g2': true },
    })
    expect(resumeKey(def, data)).toBe('why@g2')
  })
})

describe('trail and time left', () => {
  it('shows a Loop as one stop per Item', () => {
    const data = withData({ items: { goals: goals('g1', 'g2') }, order: { rank: ['g1', 'g2'] }, responses: text('why@g1', 'how@g1') })
    const stops = trailStops(flattenSteps(def, data), data)
    expect(stops.map((s) => [s.label, s.state])).toEqual([
      ['Intro', 'todo'], ['a', 'todo'], ['Goals', 'done'], ['Rank', 'done'], ['G1', 'done'], ['G2', 'todo'], ['last', 'todo'],
    ])
    expect(stops[4].keys).toEqual(['why@g1', 'how@g1'])
  })

  it('sums suggested minutes of Steps not Done and counts missing Loop Items at the minimum', () => {
    // a 2 + goals 10 + last 1 = 13, plus a Loop for the 2 goals still missing (5 each) = 10
    expect(timeLeft(def, emptyData('x'))).toEqual({ minutes: 23, atLeast: true })
  })

  it('is exact once the List has its minimum, and leaves out Done and skipped Steps', () => {
    const data = withData({
      items: { goals: goals('g1', 'g2') }, order: { rank: ['g1', 'g2'] }, seen: { intro: true },
      responses: text('a', 'why@g1', 'how@g1'), skipped: { last: true },
    })
    expect(timeLeft(def, data)).toEqual({ minutes: 5, atLeast: false }) // g2's why+how
  })

  it('formats minutes', () => {
    expect(formatMinutes(0)).toBe('less than a minute')
    expect(formatMinutes(25)).toBe('about 25 min')
    expect(formatMinutes(117)).toBe('about 1 h 57 min')
    expect(formatMinutes(120)).toBe('about 2 h')
  })
})
