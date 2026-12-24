import { useState } from 'react'
import { pickRevisit, sourceLabel, type Written } from './reading.ts'

export type RevisitEntry = Written & { href: string; /** The Exercise's name, when entries come from several. */ from?: string }

const idOf = (e: RevisitEntry) => `${e.from ?? ''}|${e.key}`

/** One random past Response with where it came from, and "Another". */
export function Revisit({ entries }: { entries: RevisitEntry[] }) {
  const keyed = entries.map((e) => ({ ...e, key: idOf(e) }))
  const [chosen, setChosen] = useState<string | null>(() => pickRevisit(keyed)?.key ?? null)
  const current = entries.find((e) => idOf(e) === chosen)
  if (!current) return null
  return (
    <aside className="revisit" aria-label="Revisit something you wrote">
      <p className="revisit-label">
        From {current.from ? `${current.from}: ` : ''}
        {sourceLabel(current)}
      </p>
      <blockquote>{current.text.length > 420 ? `${current.text.slice(0, 420).trimEnd()}…` : current.text}</blockquote>
      <p className="rb-actions">
        <button type="button" className="linklike" onClick={() => setChosen(pickRevisit(keyed, chosen ?? undefined)?.key ?? chosen)}>
          Another
        </button>
        <a href={current.href}>Open</a>
      </p>
    </aside>
  )
}
