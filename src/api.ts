import type { ExercisePayload, ExerciseSummary, ResponseRecord } from '../shared/types.ts'

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error(`${res.status}`)
  return (await res.json()) as T
}

export const listExercises = () => fetch('/api/exercises').then(json<ExerciseSummary[]>)

export const loadExercise = (id: string) =>
  fetch(`/api/exercises/${encodeURIComponent(id)}`).then(json<ExercisePayload>)

const url = (id: string, step: string) =>
  `/api/exercises/${encodeURIComponent(id)}/responses/${encodeURIComponent(step)}`

export const saveResponse = (id: string, step: string, text: string) =>
  fetch(url(id, step), {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text }),
  }).then(json<ResponseRecord>)

/** Last-chance save while the page is closing. */
export const saveResponseOnExit = (id: string, step: string, text: string) => {
  void fetch(url(id, step), {
    method: 'PUT',
    keepalive: true,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text }),
  }).catch(() => undefined)
}
