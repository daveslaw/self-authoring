import type { ExerciseData, ExercisePayload, ExerciseSummary, Item, ResponseRecord, Settings } from '../shared/types.ts'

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
    body: JSON.stringify({ text, checkpoint: true }),
  }).catch(() => undefined)
}

/** Called on leaving a Step: keeps the current text as an earlier version if it changed. */
export const checkpointResponse = (id: string, step: string) =>
  fetch(`${url(id, step)}/checkpoint`, { method: 'PUT' }).then(json<ResponseRecord>)

export const restoreResponse = (id: string, step: string, index: number) =>
  fetch(`${url(id, step)}/restore`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ index }),
  }).then(json<ResponseRecord>)

export const exportUrl = (id: string) => `/api/exercises/${encodeURIComponent(id)}/export.md`

const put = <T>(path: string, body?: unknown) =>
  fetch(path, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).then(json<T>)

const base = (id: string) => `/api/exercises/${encodeURIComponent(id)}`

/** The three calls below return the Exercise's whole saved data. */
export const saveItems = (id: string, step: string, items: Item[]) =>
  put<ExerciseData>(`${base(id)}/items/${encodeURIComponent(step)}`, { items })

export const saveOrder = (id: string, step: string, order: string[]) =>
  put<ExerciseData>(`${base(id)}/order/${encodeURIComponent(step)}`, { order })

export const markSeen = (id: string, step: string) => put<ExerciseData>(`${base(id)}/seen/${encodeURIComponent(step)}`)

export const saveItemsOnExit = (id: string, step: string, items: Item[]) => {
  void fetch(`${base(id)}/items/${encodeURIComponent(step)}`, {
    method: 'PUT',
    keepalive: true,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ items }),
  }).catch(() => undefined)
}

export const markSkipped = (id: string, key: string) => put<ExerciseData>(`${base(id)}/skipped/${encodeURIComponent(key)}`)

export const loadSettings = () => fetch('/api/settings').then(json<Settings>)

export const saveSettings = (settings: Settings) => put<Settings>('/api/settings', settings)
