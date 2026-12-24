import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { serveStatic } from '@hono/node-server/serve-static'
import { InvalidError, NotFoundError, type Store } from './store.ts'

class UnsupportedError extends Error {}

const LOCAL = new Set(['127.0.0.1', 'localhost', '[::1]'])

function hostnameOf(value: string | undefined | null): string | null {
  if (!value) return null
  try {
    return new URL(value.includes('://') ? value : `http://${value}`).hostname
  } catch {
    return null
  }
}

export interface AppOptions {
  /** Folder holding the built app (served in production). */
  distDir?: string
}

/**
 * The local API. It only ever answers to localhost: other hostnames (DNS rebinding) and
 * requests from other websites are refused.
 */
export function createApp(store: Store, options: AppOptions = {}) {
  const app = new Hono()

  app.use('*', async (c, next) => {
    const host = hostnameOf(c.req.header('host'))
    if (!host || !LOCAL.has(host)) return c.text('Forbidden', 403)
    const origin = c.req.header('origin')
    if (origin !== undefined) {
      const o = hostnameOf(origin)
      if (!o || !LOCAL.has(o)) return c.text('Forbidden', 403)
    }
    await next()
  })

  app.onError((err, c) => {
    if (err instanceof NotFoundError) return c.json({ error: err.message }, 404)
    if (err instanceof UnsupportedError) return c.json({ error: 'Send JSON' }, 415)
    if (err instanceof InvalidError) return c.json({ error: err.message }, 400)
    console.error(err)
    return c.json({ error: 'Something went wrong saving or reading your writing.' }, 500)
  })

  app.get('/api/exercises', async (c) => c.json(await store.listExercises()))

  app.get('/api/settings', async (c) => c.json(await store.loadSettings()))
  app.put('/api/settings', async (c) => c.json(await store.saveSettings(await jsonBody(c))))

  app.get('/api/exercises/:id', async (c) => c.json(await store.loadExercise(c.req.param('id'))))

  const jsonBody = async (c: Context) => {
    if (!c.req.header('content-type')?.startsWith('application/json')) throw new UnsupportedError()
    const body = await c.req.json().catch(() => null)
    if (!body || typeof body !== 'object') throw new InvalidError('Body must be JSON')
    return body as Record<string, unknown>
  }
  const limit = bodyLimit({ maxSize: 4 * 1024 * 1024, onError: (c) => c.json({ error: 'Too large' }, 413) })

  app.put('/api/exercises/:id/responses/:step', limit, async (c) => {
    const { text, checkpoint } = await jsonBody(c)
    if (typeof text !== 'string') throw new InvalidError('Body must be {"text": string}')
    return c.json(await store.saveResponse(c.req.param('id'), c.req.param('step'), text, checkpoint === true))
  })

  app.put('/api/exercises/:id/responses/:step/checkpoint', async (c) =>
    c.json(await store.checkpointResponse(c.req.param('id'), c.req.param('step'))),
  )

  app.put('/api/exercises/:id/responses/:step/restore', limit, async (c) => {
    const { index } = await jsonBody(c)
    if (typeof index !== 'number') throw new InvalidError('Body must be {"index": number}')
    return c.json(await store.restoreResponse(c.req.param('id'), c.req.param('step'), index))
  })

  app.get('/api/exercises/:id/export.md', async (c) => {
    const id = c.req.param('id')
    const md = await store.exportMarkdown(id)
    return c.body(md, 200, {
      'content-type': 'text/markdown; charset=utf-8',
      'content-disposition': `attachment; filename="${id}.md"`,
    })
  })

  app.put('/api/exercises/:id/items/:step', limit, async (c) => {
    const { items } = await jsonBody(c)
    return c.json(await store.saveItems(c.req.param('id'), c.req.param('step'), items as never))
  })

  app.put('/api/exercises/:id/order/:step', limit, async (c) => {
    const { order } = await jsonBody(c)
    return c.json(await store.saveOrder(c.req.param('id'), c.req.param('step'), order as never))
  })

  app.put('/api/exercises/:id/seen/:step', async (c) => c.json(await store.markSeen(c.req.param('id'), c.req.param('step'))))

  app.put('/api/exercises/:id/skipped/:key', async (c) => c.json(await store.markSkipped(c.req.param('id'), c.req.param('key'))))

  if (options.distDir) {
    app.use('/*', serveStatic({ root: options.distDir }))
  }

  return app
}
