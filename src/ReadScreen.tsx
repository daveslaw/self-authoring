import { useState } from 'react'
import type { ExerciseData, ExerciseDefinition, ResponseRecord, StorySummaryView } from '../shared/types.ts'
import { activeItems, itemsOfStep } from '../shared/definition.ts'
import { exportUrl } from './api.ts'
import { flattenSteps } from './engine.ts'
import { firstLine, firstWrittenAbout, loopGroups, searchWriting, sourceLabel, writtenEntries } from './reading.ts'
import { ResponseBlock } from './ResponseBlock.tsx'
import { Revisit } from './Revisit.tsx'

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
        {' · '}
        <a href="#/">Home</a>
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
      const over = definition.stages.flatMap((st) => st.steps).find((e) => e.id === g.loop.over)
      return [g.sourceStepId, over?.id ?? '']
    }),
  )
  const story = definition.summaryView
  const inStory = story ? new Set(groups.filter((g) => g.loop.over === story.parents || g.sourceStepId === story.children || g.sourceStepId === story.marked || g.loop.steps.some((st) => st.id === story.children)).map((g) => g.loop.id)) : new Set<string>()

  /** A Stage with nothing left to show (the story view or a Loop's Items cover it) gets no heading. */
  const hasContent = (stage: ExerciseDefinition['stages'][number]) =>
    stage.steps.some(
      (e) =>
        e.kind === 'write' ||
        (e.kind === 'loop' && !inStory.has(e.id)) ||
        ((e.kind === 'list' || e.kind === 'pick') && !covered.has(e.id) && e.id !== story?.parents && e.id !== story?.marked),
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
          <Revisit entries={entries.map((e) => ({ ...e, href: e.item ? item(e.item.id) : stop(e.key) }))} />
          {story && (
            <section className="read-stage">
              <h2>Your story</h2>
              <Story view={story} data={data} definition={definition} item={item} />
            </section>
          )}
          {definition.stages.filter(hasContent).map((stage) => (
            <section key={stage.id} className="read-stage">
              <h2>{stage.title}</h2>
              {stage.steps.map((entry) => {
                if (entry.kind === 'loop') {
                  if (inStory.has(entry.id)) return null
                  const g = groups.find((x) => x.loop === entry)
                  if (!g) return null
                  const writes = entry.steps.filter((st) => st.kind === 'write')
                  return (
                    <ol key={entry.id} className="item-rows">
                      {g.items.map((it) => {
                        const keys = writes.map((st) => `${st.id}@${it.id}`)
                        const writtenCount = keys.filter((k) => (data.responses[k]?.text.trim() ?? '') !== '').length
                        const first = keys.map((k) => data.responses[k]?.text ?? '').find((t) => t.trim() !== '')
                        return (
                          <li key={it.id}>
                            <a href={item(it.id)} className="item-row">
                              <b>{it.title}</b>
                              <span className={first ? '' : 'mute'}>{first ? firstLine(first) : writes.length ? 'Not started' : ' '}</span>
                              {writes.length > 0 && (
                                <small>
                                  {writtenCount} of {keys.length} written
                                </small>
                              )}
                            </a>
                          </li>
                        )
                      })}
                    </ol>
                  )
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
                if ((entry.kind === 'list' || entry.kind === 'pick') && !covered.has(entry.id)) {
                  const items = activeItems(data, entry.id)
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
  const parent = home.placed[at]?.parent
  const nameOf = cap(home.itemName)

  return (
    <>
      <header className="item-head">
        <p className="about">
          {nameOf} {at + 1} of {home.items.length}
          {parent ? ` · ${parent.title}` : ''}
        </p>
        <h1 className="question">{it.title}</h1>
        {it.text && <p className="item-text">{it.text}</p>}
        <p className="mute small">
          <a href={stop(parent ? `${home.sourceStepId}@${parent.id}` : home.sourceStepId)}>Change this {home.itemName} in the list</a>
        </p>
      </header>
      {groups.map((g) =>
        g.loop.steps.map((s) => {
          const key = `${s.id}@${it.id}`
          if (s.kind === 'list') {
            const kids = activeItems(data, key)
            return (
              <section key={key} className="rb">
                <h3 className="rb-title">{s.title}</h3>
                {kids.length === 0 ? (
                  <p className="rb-empty">
                    Nothing here yet. <a href={stop(key)}>Continue here</a>
                  </p>
                ) : (
                  <ul className="kids">
                    {kids.map((k) => (
                      <li key={k.id}>
                        <a href={item(k.id)}>{k.title}</a>
                        {k.text && <span className="mute"> · {firstLine(k.text, 120)}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )
          }
          return (
            <ResponseBlock
              key={key}
              exerciseId={exerciseId}
              respKey={key}
              title={s.title}
              question={s.question}
              record={data.responses[key]}
              writeHref={stop(key)}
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

/** The story view: each parent Item (an epoch) is a chapter along a spine, its child Items (experiences) beneath it. */
function Story({
  view,
  data,
  definition,
  item,
}: {
  view: StorySummaryView
  data: ExerciseData
  definition: ExerciseDefinition
  item: (id: string) => string
}) {
  const parents = itemsOfStep(definition, data, view.parents)
  const marked = new Set(view.marked ? activeItems(data, view.marked).map((i) => i.id) : [])
  if (parents.length === 0) return <p className="rb-empty">Your story will appear here once you have divided your life into epochs.</p>
  return (
    <ol className="spine" aria-label="Your story">
      {parents.map(({ item: epoch }) => {
        const kids = activeItems(data, `${view.children}@${epoch.id}`)
        return (
          <li key={epoch.id} className="chapter">
            <h3>
              <a href={item(epoch.id)}>{epoch.title}</a>
            </h3>
            {epoch.text && <p className="chapter-text">{epoch.text}</p>}
            {kids.length === 0 ? (
              <p className="mute small">No experiences yet.</p>
            ) : (
              <ul className="beats">
                {kids.map((k) => {
                  const first = firstWrittenAbout(data, k.id)
                  return (
                    <li key={k.id} className={marked.has(k.id) ? 'critical' : ''}>
                      <a href={item(k.id)}>
                        <b>{k.title}</b>
                        {marked.has(k.id) && <em className="flag">critical</em>}
                        <span className={first || k.text ? '' : 'mute'}>{k.text ? firstLine(k.text, 100) : first ? firstLine(first, 100) : 'Not written about yet'}</span>
                      </a>
                    </li>
                  )
                })}
              </ul>
            )}
          </li>
        )
      })}
    </ol>
  )
}
