import { describe, expect, it } from 'vitest'
import type { ExerciseData, ExerciseDefinition } from '../shared/types.ts'
import { countWords, flattenSteps, isDone, resumeStepId } from './engine.ts'

const w = (id: string) => ({ id, kind: 'write' as const, title: id, question: id })
const def: ExerciseDefinition = {
  id: 'x',
  title: 'X',
  stages: [
    { id: 's1', title: 'One', steps: [w('a'), w('b')] },
    { id: 's2', title: 'Two', steps: [w('c')] },
  ],
}
const data = (texts: Record<string, string>): ExerciseData => ({
  version: 1,
  exerciseId: 'x',
  responses: Object.fromEntries(Object.entries(texts).map(([k, text]) => [k, { text, updatedAt: '' }])),
})

describe('engine', () => {
  it('flattens Steps across Stages with positions', () => {
    const flat = flattenSteps(def)
    expect(flat.map((f) => [f.step.id, f.index, f.indexInStage, f.stage.id])).toEqual([
      ['a', 0, 0, 's1'],
      ['b', 1, 1, 's1'],
      ['c', 2, 0, 's2'],
    ])
  })

  it('treats a Write step as Done once it has text', () => {
    expect(isDone(def.stages[0].steps[0], data({ a: 'hi' }))).toBe(true)
    expect(isDone(def.stages[0].steps[0], data({ a: '   ' }))).toBe(false)
    expect(isDone(def.stages[0].steps[0], data({}))).toBe(false)
  })

  it('resumes at the first Step not Done, even if later ones are Done', () => {
    expect(resumeStepId(def, data({}))).toBe('a')
    expect(resumeStepId(def, data({ a: 'x' }))).toBe('b')
    expect(resumeStepId(def, data({ a: 'x', c: 'z' }))).toBe('b')
  })

  it('returns null when every Step is Done', () => {
    expect(resumeStepId(def, data({ a: 'x', b: 'y', c: 'z' }))).toBeNull()
  })

  it('counts words', () => {
    expect(countWords('')).toBe(0)
    expect(countWords('  one  two\nthree ')).toBe(3)
  })
})
