import { useState } from 'react'
import type { ExerciseData, ExerciseDefinition, ResponseRecord } from '../shared/types.ts'
import { exportUrl } from './api.ts'
import { flattenSteps } from './engine.ts'
import { firstLine, loopGroups, pickRevisit, searchWriting, sourceLabel, writtenEntries, type Written } from './reading.ts'
import { ResponseBlock } from './ResponseBlock.tsx'

interface Props {
  exerciseId: string
  definition: ExerciseDefinition
  data: ExerciseData
  /** An Item id for the Item page; null for the Summary. */
  itemId: string | null
  onSaved: (key: string, record: ResponseRecord) => void
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** The reading pages: a Summary of the whole Exercise and a page per Item. Same views mid-Exercise and finished. */
export function ReadScreen({ exerciseId, definition, data, itemId, onSaved }: Props) {
  const base = `#/${encodeURIComponent(exerciseId)}`
  const stop = (key: string) => `${base}/${encodeURIComponent(key)}`
  const item = (id: string) => `${base}/read/${encodeURIComponent(id)}`

  return (
    <main className="page read">
      <p className="read-top">
        <a href={base}>← Back to writing</a>
        {itemId && (
          <>
            {' · '}
            <a href={`${base}/read`}>All your writing</a>
          </>
        )}
      </p>
      {itemId ? (
        <ItemPage {...{ exerciseId, definition, data, itemId, onSaved, stop, item, summary: `${base}/read` }} />
      ) : (
        <Summary {...{ exerciseId, definition, data, onSaved, stop, item }} />
      )}
    </main>
  )
}

interface PageProps {
  exerciseId: string
  definition: ExerciseDefinition
  data: ExerciseData
  onSaved: (key: string, record: ResponseRecord) => void
  stop: (key: string) => string
  item: (id: string) => string
}

function Summary({ exerciseId, definition, data, onSaved, stop, item }: PageProps) {
  const [query, setQuery] = useState('')
  const [copied, setCopied] = useState<'' | 'copied' | 'failed'>('')
  const entries = writtenEntries(definition, data)
  const groups = loopGroups(definition, data)
  const covered = new Set(
    groups.flatMap((g) => {
      const order = definition.stages.flatMap((s) => s.steps).find((e) => e.id === g.loop.over)
      return order?.kind === 'order' ? [order.of, order.id] : []
    }),
  )

  const copyAll = async () => {
    try {
      const md = await fetch(exportUrl(exerciseId)).then((r) => r.text())
      await navigator.clipboard.writeText(md)
      setCopied('copied')
    } catch {
      setCopied('failed')
    }
    window.setTimeout(() => setCopied(''), 2500)
  }

  const hits = searchWriting(definition, data, query)

  return (
    <>
      <header className="read-head">
        <h1 className="question">{definition.title}: your writing</h1>
        <div className="read-tools">
          <input
            type="search"
            className="search"
            placeholder="Search your writing"
            aria-label="Search your writing"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="button" className="btn" onClick={copyAll}>
            {copied === 'copied' ? 'Copied' : copied === 'failed' ? 'Couldn’t copy' : 'Copy all'}
          </button>
          <a className="btn" href={exportUrl(exerciseId)} download>
            Download as Markdown
          </a>
        </div>
      </header>

      {query.trim() ? (
        <section aria-live="polite">
          <p className="mute">
            {hits.length === 0 ? `Nothing found for “${query.trim()}”.` : `${hits.length} ${hits.length === 1 ? 'place' : 'places'} mention “${query.trim()}”.`}
          </p>
          <ul className="plain hits">
            {hits.map((h, n) => (
              <li key={n}>
                <a className="hit" href={h.written ? (h.written.item ? item(h.written.item.id) : stop(h.written.key)) : item(h.item!.id)}>
                  <b>{h.written ? sourceLabel(h.written) : `${cap(h.itemName ?? 'item')}: ${h.item!.title}`}</b>
                  <span>
                    {h.snippet.before}
                    <mark>{h.snippet.match}</mark>
                    {h.snippet.after}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <>
          <Revisit entries={entries} item={item} stop={stop} />
          {definition.stages.map((stage) => (
            <section key={stage.id} className="read-stage">
              <h2>{stage.title}</h2>
              {stage.steps.map((entry) => {
                if (entry.kind === 'loop') {
                  const g = groups.find((x) => x.loop === entry)
                  return g ? (
                    <ol key={entry.id} className="item-rows">
                      {g.items.map((it) => {
                        const keys = entry.steps.map((s) => `${s.id}@${it.id}`)
                        const writtenCount = keys.filter((k) => (data.responses[k]?.text.trim() ?? '') !== '').length
                        const first = keys.map((k) => data.responses[k]?.text ?? '').find((t) => t.trim() !== '')
                        return (
                          <li key={it.id}>
                            <a href={item(it.id)} className="item-row">
                              <b>{it.title}</b>
                              <span className={first ? '' : 'mute'}>
                                {first ? firstLine(first) : 'Not started'}
                              </span>
                              <small>
                                {writtenCount} of {keys.length} written
                              </small>
                            </a>
                          </li>
                        )
                      })}
                    </ol>
                  ) : null
                }
                if (entry.kind === 'write') {
                  return (
                    <ResponseBlock
                      key={entry.id}
                      exerciseId={exerciseId}
                      respKey={entry.id}
                      title={entry.title}
                      question={entry.question}
                      record={data.responses[entry.id]}
                      writeHref={stop(entry.id)}
                      onSaved={onSaved}
                    />
                  )
                }
                if (entry.kind === 'list' && !covered.has(entry.id)) {
                  const items = (data.items[entry.id] ?? []).filter((i) => !i.setAside && i.title.trim() !== '')
                  return (
                    <section key={entry.id} className="rb">
                      <h3 className="rb-title">{entry.title}</h3>
                      {items.length === 0 ? (
                        <p className="rb-empty">
                          Nothing here yet. <a href={stop(entry.id)}>Continue here</a>
                        </p>
                      ) : (
                        <ul className="plain-list">
                          {items.map((i) => (
                            <li key={i.id}>
                              <b>{i.title}</b>
                              {i.text && <span> — {i.text}</span>}
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  )
                }
                return null
              })}
            </section>
          ))}
        </>
      )}
    </>
  )
}

function Revisit({ entries, item, stop }: { entries: Written[]; item: (id: string) => string; stop: (key: string) => string }) {
  const [pick, setPick] = useState<Written | null>(() => pickRevisit(entries))
  if (!pick) return null
  // The pick may have been edited since; show what is saved now.
  const current = entries.find((e) => e.key === pick.key) ?? pick
  return (
    <aside className="revisit" aria-label="Revisit something you wrote">
      <p className="revisit-label">From {sourceLabel(current)}</p>
      <blockquote>{current.text.length > 420 ? `${current.text.slice(0, 420).trimEnd()}…` : current.text}</blockquote>
      <p className="rb-actions">
        <button type="button" className="linklike" onClick={() => setPick(pickRevisit(entries, current.key))}>
          Another
        </button>
        <a href={current.item ? item(current.item.id) : stop(current.key)}>Open</a>
      </p>
    </aside>
  )
}

function ItemPage({
  exerciseId,
  definition,
  data,
  itemId,
  onSaved,
  stop,
  item,
  summary,
}: PageProps & { itemId: string; summary: string }) {
  const groups = loopGroups(definition, data).filter((g) => g.items.some((i) => i.id === itemId))
  const home = groups[0]
  const it = home?.items.find((i) => i.id === itemId)
  if (!home || !it) {
    return (
      <>
        <h1 className="question">That page isn’t here</h1>
        <p>
          <a href={summary}>Back to your writing</a>
        </p>
      </>
    )
  }
  const at = home.items.findIndex((i) => i.id === itemId)
  const prev = home.items[at - 1]
  const next = home.items[at + 1]
  const flat = flattenSteps(definition, data)
  const nameOf = cap(home.itemName)

  return (
    <>
      <header className="item-head">
        <p className="about">
          {nameOf} {at + 1} of {home.items.length}
        </p>
        <h1 className="question">{it.title}</h1>
        {it.text && <p className="item-text">{it.text}</p>}
        <p className="mute small">
          <a href={stop(home.listStepId)}>Change this {home.itemName} in the list</a>
        </p>
      </header>
      {groups.map((g) =>
        g.loop.steps.map((s) => {
          const key = `${s.id}@${it.id}`
          return (
            <ResponseBlock
              key={key}
              exerciseId={exerciseId}
              respKey={key}
              title={s.title}
              question={s.question}
              record={data.responses[key]}
              writeHref={stop(flat.find((f) => f.key === key)?.key ?? key)}
              onSaved={onSaved}
            />
          )
        }),
      )}
      <nav className="nav item-nav">
        {prev ? <a className="btn" href={item(prev.id)}>← {prev.title}</a> : <span />}
        {next ? <a className="btn" href={item(next.id)}>{next.title} →</a> : <span />}
      </nav>
    </>
  )
}
