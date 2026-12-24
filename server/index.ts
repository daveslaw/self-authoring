import { serve } from '@hono/node-server'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createApp } from './app.ts'
import { loadConfig } from './config.ts'
import { Store } from './store.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const config = loadConfig(root)
const dist = path.join(root, 'dist')

const app = createApp(new Store(config), {
  distDir: existsSync(dist) ? path.relative(process.cwd(), dist) || '.' : undefined,
})

// 127.0.0.1 only: nothing else on your network can reach your writing.
serve({ fetch: app.fetch, hostname: '127.0.0.1', port: config.port }, (info) => {
  console.log(`Self Authoring is running at http://127.0.0.1:${info.port}`)
  console.log(`Your writing is saved in ${config.dataDir}`)
  if (!existsSync(dist)) console.log('(No built app found: run "npm run build", or use "npm run dev:client".)')
})
