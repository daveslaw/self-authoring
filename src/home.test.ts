import { describe, expect, it } from 'vitest'
import { emptyData } from '../shared/definition.ts'
import type { ExerciseDefinition } from '../shared/types.ts'
import { chooseNext, pathOrder, statusOf, type Status } from './home.ts'
import { buildIcs } from './ics.ts'

const def: ExerciseDefinition = {
  id: 'x',
  title: 'X',
  stages: [{ id: 's', title: 'S', steps: [{ id: 'a', kind: 'write', title: 'A', question: 'q', suggestedMinutes: 5 }, { id: 'b', kind: 'write', title: 'B', question: 'q', suggestedMinutes: 5 }] }],
}
const rec = (text: string, updatedAt = '2026-01-02T00:00:00Z') => ({ text, updatedAt })

describe('statusOf', () => {
  it('is new, started, then finished', () => {
    expect(statusOf(def, emptyData('x')).state).toBe('new')
    const part = statusOf(def, { ...emptyData('x'), responses: { a: rec('hi') } })
    expect(part).toMatchObject({ state: 'started', stopsDone: 1, stopsTotal: 2, resumeAt: 'B', anyWritten: true })
    expect(part.left.minutes).toBe(5)
    expect(part.whole.minutes).toBe(10)
    expect(statusOf(def, { ...emptyData('x'), responses: { a: rec('hi'), b: rec('yo') } }).state).toBe('finished')
  })
})

const st = (id: string, state: Status['state'], lastWorked: string | null = null) => ({ id, state, lastWorked }) as Status

describe('chooseNext', () => {
  it('prefers the most recently worked Exercise in progress', () => {
    const n = chooseNext([st('a', 'started', '2026-01-01'), st('b', 'started', '2026-02-01'), st('c', 'new')])
    expect(n).toMatchObject({ kind: 'continue', status: { id: 'b' } })
  })
  it('begins the first new one, and looks back when all are finished', () => {
    expect(chooseNext([st('a', 'finished'), st('b', 'new')])).toMatchObject({ kind: 'begin', status: { id: 'b' } })
    expect(chooseNext([st('a', 'finished')])).toEqual({ kind: 'look-back' })
  })
})

describe('pathOrder', () => {
  const four = ['past-authoring', 'future-authoring', 'present-virtues', 'present-faults'].map((id) => ({ id }))
  it('suggests Faults, Future, Virtues, Past, or Past first', () => {
    expect(pathOrder(four, false).map((x) => x.id)).toEqual(['present-faults', 'future-authoring', 'present-virtues', 'past-authoring'])
    expect(pathOrder(four, true)[0].id).toBe('past-authoring')
    expect(pathOrder([{ id: 'zzz' }, { id: 'future-authoring' }], false).map((x) => x.id)).toEqual(['future-authoring', 'zzz'])
  })
})

describe('buildIcs', () => {
  it('repeats weekly on the chosen days, starting at the next one', () => {
    const now = new Date(2026, 0, 7, 12, 0) // Wednesday
    const ics = buildIcs({ days: [1, 3], time: '09:30', url: 'http://127.0.0.1:4173/', now })
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,WE')
    expect(ics).toContain('DTSTART:20260112T093000') // Wednesday 9:30 has passed: next is Monday
    expect(ics).toContain('DTEND:20260112T100000')
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(buildIcs({ days: [3], time: '15:00', url: 'u', now })).toContain('DTSTART:20260107T150000')
  })
})
