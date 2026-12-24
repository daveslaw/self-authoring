import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from './app.ts'
import { Store } from './store.ts'

let root: string
let app: ReturnType<typeof createApp>

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), 'sa-app-'))
  await mkdir(path.join(root, 'content'))
  await writeFile(
    path.join(root, 'content', 'demo.json'),
    JSON.stringify({
      id: 'demo',
      title: 'Demo',
      stages: [{ id: 's', title: 'S', steps: [{ id: 'a', kind: 'write', title: 'A', question: 'Q?' }] }],
    }),
  )
  app = createApp(new Store({ dataDir: path.join(root, 'data'), contentDir: path.join(root, 'content') }))
})
afterEach(() => rm(root, { recursive: true, force: true }))

const local = { host: '127.0.0.1:4173' }
const put = (body: unknown, headers: Record<string, string> = {}) =>
  app.request('/api/exercises/demo/responses/a', {
    method: 'PUT',
    headers: { ...local, 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })

describe('API', () => {
  it('lists and loads Exercises', async () => {
    const list = await app.request('/api/exercises', { headers: local })
    expect(await list.json()).toEqual([{ id: 'demo', title: 'Demo' }])
    const one = await app.request('/api/exercises/demo', { headers: local })
    expect((await one.json()).data.responses).toEqual({})
  })

  it('saves a Response', async () => {
    const res = await put({ text: 'hi' })
    expect(res.status).toBe(200)
    const again = await app.request('/api/exercises/demo', { headers: local })
    expect((await again.json()).data.responses.a.text).toBe('hi')
  })

  it('refuses other hostnames (DNS rebinding) and other websites', async () => {
    expect((await app.request('/api/exercises', { headers: { host: 'evil.example' } })).status).toBe(403)
    expect((await put({ text: 'x' }, { origin: 'https://evil.example' })).status).toBe(403)
  })

  it('refuses non-JSON bodies, bad bodies and unknown things', async () => {
    expect((await put({ text: 'x' }, { 'content-type': 'text/plain' })).status).toBe(415)
    expect((await put({ nope: 1 })).status).toBe(400)
    expect((await app.request('/api/exercises/missing', { headers: local })).status).toBe(404)
  })
})
