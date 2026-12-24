import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'

export interface Config {
  port: number
  dataDir: string
  contentDir: string
}

/** Reads config.json (optional) next to the project; relative paths are relative to the project. */
export function loadConfig(root: string): Config {
  const file = path.join(root, 'config.json')
  const raw = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Partial<Config>) : {}
  return {
    port: raw.port ?? 4173,
    dataDir: path.resolve(root, raw.dataDir ?? './data'),
    contentDir: path.resolve(root, raw.contentDir ?? './content'),
  }
}
