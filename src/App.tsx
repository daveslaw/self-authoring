import { useCallback, useEffect, useRef, useState } from 'react'
import { activeItems, orderedItems, pickGroups } from '../shared/definition.ts'
import type { ExerciseData, ExercisePayload, ExerciseSummary, ResponseRecord } from '../shared/types.ts'
import { listExercises, loadExercise, markSeen, markSkipped } from './api.ts'
import { flattenSteps, isDone, isSkipped, resumeKey, timeLeft, trailStops } from './engine.ts'
import { writtenEntries, firstLine } from './reading.ts'
import { useHashRoute } from './useHashRoute.ts'
import { BackgroundPanel } from './BackgroundPanel.tsx'
import { Home } from './Home.tsx'
import { Drawer } from './Drawer.tsx'
import { GuideStep } from './GuideStep.tsx'
import { PickStep } from './PickStep.tsx'
import { ListStep } from './ListStep.tsx'
import { OrderStep } from './OrderStep.tsx'
import { StepMap } from './StepMap.tsx'
import { Trail } from './Trail.tsx'
import { ReadScreen } from './ReadScreen.tsx'
import { WriteStep } from './WriteStep.tsx'

export function App() {
  const [route, go] = useHashRoute()
  const [exercises, setExercises] = useState<ExerciseSummary[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    listExercises().then(setExercises, () => setFailed(true))
  }, [])

  if (failed) {
    return (
      <Message title="Can’t reach the app’s server">
        Start it with start.bat (or “npm start”), then reload this page.
      </Message>
    )
  }
  if (!exercises) return null
  if (exercises.length === 0) {
    return (
      <Message title="No Exercises found">
        Put an Exercise definition (a .json file) in the content folder, then reload.
      </Message>
    )
  }
  if (!route.exerciseId) return <Home exercises={exercises} />
  return <ExerciseScreen key={route.exerciseId} id={route.exerciseId} stepId={route.stepId} sub={route.sub ?? null} go={go} />
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="page narrow">
      <h1 className="question">{title}</h1>
      <p className="hints">{children}</p>
    </main>
  )
}

interface ExerciseProps {
  id: string
  /** The route's stop key: a step id, "stepId@itemId" inside a Loop, or "end". */
  stepId: string | null
  /** On the reading pages: the Item being read. */
  sub: string | null
  go: ReturnType<typeof useHashRoute>[1]
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

type DrawerState = null | { kind: 'map' } | { kind: 'background'; stageId: string }

function ExerciseScreen({ id, stepId, sub, go }: ExerciseProps) {
  const [payload, setPayload] = useState<ExercisePayload | null>(null)
  const [failed, setFailed] = useState(false)
  const [drawer, setDrawer] = useState<DrawerState>(null)
  /** Where you left off in each Stage's Background (null = the contents list). */
  const [bgPage, setBgPage] = useState<Record<string, string | null>>({})
  /** True when opening the Exercise sent you to where you left off. */
  const [resumed, setResumed] = useState(false)
  const beforeNext = useRef<(() => Promise<void>) | null>(null)
  const registerBeforeNext = useCallback((fn: (() => Promise<void>) | null) => {
    beforeNext.current = fn
  }, [])

  useEffect(() => {
    loadExercise(id).then(setPayload, () => setFailed(true))
  }, [id])

  const onSaved = useCallback((key: string, record: ResponseRecord) => {
    setPayload((p) => p && { ...p, data: { ...p.data, responses: { ...p.data.responses, [key]: record } } })
  }, [])
  /** Items, order, seen and skipped come back from the server; Responses here are never older than its copy. */
  const onData = useCallback((data: ExerciseData) => {
    setPayload((p) => p && { ...p, data: { ...data, responses: { ...data.responses, ...p.data.responses } } })
  }, [])
  const closeDrawer = useCallback(() => setDrawer(null), [])

  const flat = payload ? flattenSteps(payload.definition, payload.data) : []
  // Opening the Exercise lands on the first Step neither Done nor skipped.
  const resume = payload ? (resumeKey(payload.definition, payload.data) ?? flat[flat.length - 1]?.key) : null
  useEffect(() => {
    if (payload && !stepId && resume) {
      setResumed(true)
      go({ exerciseId: id, stepId: resume }, true)
    }
  }, [payload, stepId, resume])

  if (failed) return <Message title="Couldn’t open this Exercise">Check that the server is running, then reload.</Message>
  if (!payload) return null

  const { definition, data } = payload
  const hash = (key: string) => `#/${encodeURIComponent(id)}/${encodeURIComponent(key)}`

  if (stepId === 'read') {
    return <ReadScreen exerciseId={id} definition={definition} data={data} itemId={sub} onSaved={onSaved} />
  }

  if (stepId?.startsWith('done~')) {
    const stage = definition.stages.find((st) => st.id === stepId.slice(5))
    if (stage) return <StageDone exerciseId={id} definition={definition} data={data} flat={flat} stage={stage} hash={hash} go={go} />
  }

  if (stepId === 'end') {
    const left = flat.find((f) => !isDone(f, data))
    return (
      <main className="page narrow">
        {left ? (
          <>
            <h1 className="question">You’ve reached the end</h1>
            <p className="hints">Some steps aren’t finished yet. Everything you wrote is saved.</p>
            <p>
              <a className="btn primary" href={hash(left.key)}>
                Go to the first unfinished step
              </a>
            </p>
          </>
        ) : (
          <>
            <h1 className="question">You’ve finished {definition.title}</h1>
            <p className="hints">Everything you wrote is saved. Nothing is locked: you can change any of it later.</p>
            <p className="end-links">
              <a className="btn primary" href={hash('read')}>
                Read your writing
              </a>{' '}
              <a className="btn" href={hash(flat[flat.length - 1].key)}>
                Back to the last step
              </a>{' '}
              <a className="btn" href="#/">
                Home
              </a>
            </p>
          </>
        )}
      </main>
    )
  }

  const at = flat.find((f) => f.key === stepId)
  if (!at) return null
  const prev = flat[at.index - 1]
  const next = flat[at.index + 1]
  const { step } = at
  // Leaving the last Step of a Stage goes through that Stage's closing screen (which skips itself if it isn't finished).
  const after = !next ? 'end' : next.stage !== at.stage ? `done~${at.stage.id}` : next.key
  const endsStage = !next || next.stage !== at.stage
  const endsItem = Boolean(at.item) && (endsStage || next?.item?.id !== at.item?.id)
  // Only blocked where a Step needs Items that don't exist yet.
  const blocked = step.kind === 'order' && activeItems(data, step.of).length === 0

  const goNext = async (e: React.MouseEvent) => {
    e.preventDefault()
    if (blocked) return
    try {
      if (step.kind === 'guide') {
        if (!data.seen[step.id]) onData(await markSeen(id, step.id))
      } else {
        await beforeNext.current?.()
        // Moving past an unfinished Step skips it: it stays visible, never blocks, and resume passes it by.
        if (!isDone(at, data) && !data.skipped[at.key]) onData(await markSkipped(id, at.key))
      }
    } catch {
      /* a failed confirm doesn't stop you moving on; the Step shows its own save status */
    }
    setResumed(false)
    go({ exerciseId: id, stepId: after })
  }

  const itemLabel = at.loop ? `${cap(at.loop.itemName)} ${at.loop.position + 1} of ${at.loop.count}${at.parent ? ` · ${at.parent.title}` : ''}` : ''
  const aboutText = at.item && at.loop ? `${itemLabel}: ${at.item.title}` : undefined
  const stops = trailStops(flat, data)
  const skipped = flat.filter((f) => isSkipped(f, data))
  const stage = at.stage
  const stageStops = stops.filter((st) => st.stage === stage)
  const place = stageStops.findIndex((st) => st.keys.includes(at.key)) + 1
  const suggested = step.kind === 'guide' ? undefined : step.suggestedMinutes

  const openBackground = (stageId: string, topic?: string) => {
    if (topic) setBgPage((m) => ({ ...m, [stageId]: topic }))
    setDrawer({ kind: 'background', stageId })
  }
  const bgStage = drawer?.kind === 'background' ? definition.stages.find((s) => s.id === drawer.stageId) : undefined

  return (
    <>
      <Trail
        stages={definition.stages}
        stops={stops}
        current={at}
        timeLeft={timeLeft(definition, data)}
        skippedCount={new Set(skipped.map((f) => (f.item ? f.item.id : f.key))).size}
        firstSkippedHref={skipped[0] ? hash(skipped[0].key) : null}
        hrefFor={hash}
        readHref={hash('read')}
        homeHref="#/"
        onOpenMap={() => setDrawer({ kind: 'map' })}
      />
      <div className="shell">
        <main className="card">
          {resumed && <p className="resumed">Continue where you left off.</p>}
          {step.kind === 'write' && (
            <WriteStep
              key={at.key}
              exerciseId={id}
              step={step}
              responseKey={at.key}
              initialText={data.responses[at.key]?.text ?? ''}
              about={at.item && at.loop ? { label: itemLabel, item: at.item } : undefined}
              onSaved={onSaved}
            />
          )}
          {step.kind === 'list' && (
            <ListStep
              key={at.key}
              exerciseId={id}
              step={step}
              stepKey={at.key}
              about={aboutText}
              savedItems={data.items[at.key] ?? []}
              onData={onData}
            />
          )}
          {step.kind === 'pick' && (
            <PickStep
              key={at.key}
              exerciseId={id}
              step={step}
              savedItems={data.items[step.id] ?? []}
              groups={pickGroups(definition, data, step)}
              onData={onData}
            />
          )}
          {step.kind === 'order' && (
            <OrderStep
              key={at.key}
              exerciseId={id}
              step={step}
              items={orderedItems(definition, data, step.id)}
              hasSavedOrder={data.order[step.id] !== undefined}
              onData={onData}
              registerBeforeNext={registerBeforeNext}
            />
          )}
          {step.kind === 'guide' && <GuideStep key={at.key} step={step} />}
          {(endsStage || endsItem) && (
            <p className="stop-note">
              {endsStage ? `That’s the end of ${stage.title}.` : `That’s the end of ${at.loop ? cap(at.loop.itemName) : 'this'} ${at.loop ? at.loop.position + 1 : ''}.`} A good place to stop for now:
              everything is saved. <a href="#/">Back to home</a>
            </p>
          )}
          <nav className="nav">
            {prev ? (
              <a className="btn" href={hash(prev.key)} onClick={() => setResumed(false)}>
                Back
              </a>
            ) : (
              <span />
            )}
            <a className={`btn primary ${blocked ? 'disabled' : ''}`} href={hash(after)} aria-disabled={blocked} onClick={goNext}>
              Next
            </a>
          </nav>
        </main>
        <aside className="margin" aria-label="Where you are">
          <p className="here">
            <b>
              {stage.title} · {place} of {stageStops.length}
            </b>
            {step.title}
          </p>
          {at.loop && at.item && (
            <p>
              <b>
                {cap(at.loop.itemName)} {at.loop.position + 1} of {at.loop.count}
              </b>
              {at.item.title}
              {at.parent && <span className="mute"> ({at.parent.title})</span>}
            </p>
          )}
          {suggested && (
            <p>
              <b>About {suggested} min</b>
              suggested for this step
            </p>
          )}
          {stage.background && (
            <p>
              <button type="button" className="linklike" onClick={() => openBackground(stage.id, step.backgroundPage)}>
                Background
              </button>
            </p>
          )}
        </aside>
      </div>
      {drawer?.kind === 'map' && (
        <Drawer title="Step map" onClose={closeDrawer}>
          <StepMap
            definition={definition}
            data={data}
            flat={flat}
            currentKey={at.key}
            hrefFor={hash}
            onNavigate={closeDrawer}
            onOpenBackground={(stageId) => openBackground(stageId)}
          />
        </Drawer>
      )}
      {bgStage && (
        <Drawer
          title={`Background · ${bgStage.title}`}
          onClose={closeDrawer}
        >
          <BackgroundPanel
            stage={bgStage}
            pageId={bgPage[bgStage.id] ?? null}
            onPage={(pageId) => setBgPage((m) => ({ ...m, [bgStage.id]: pageId }))}
          />
        </Drawer>
      )}
    </>
  )
}

interface StageDoneProps {
  exerciseId: string
  definition: ExercisePayload['definition']
  data: ExerciseData
  flat: ReturnType<typeof flattenSteps>
  stage: ExercisePayload['definition']['stages'][number]
  hash: (key: string) => string
  go: ReturnType<typeof useHashRoute>[1]
}

/** A calm closing screen after the last Step of a Stage: what you wrote, and where to go next. */
function StageDone({ exerciseId, definition, data, flat, stage, hash, go }: StageDoneProps) {
  const mine = flat.filter((f) => f.stage === stage)
  const finished = mine.length > 0 && mine.every((f) => isDone(f, data))
  const at = definition.stages.indexOf(stage)
  const nextFlat = flat.find((f) => definition.stages.indexOf(f.stage) > at)
  const nextStage = nextFlat?.stage

  useEffect(() => {
    if (!finished) go({ exerciseId, stepId: nextFlat?.key ?? 'end' }, true)
  }, [finished])
  if (!finished) return null

  const excerpts = writtenEntries(definition, data).filter((w) => w.stageTitle === stage.title).slice(0, 3)
  return (
    <main className="page narrow closing">
      <h1 className="question">You’ve finished {stage.title}</h1>
      <p className="hints">Everything you wrote is saved. This is a good place to stop for now.</p>
      {excerpts.length > 0 && (
        <div className="excerpts">
          {excerpts.map((w) => (
            <blockquote key={w.key}>{firstLine(w.text, 160)}</blockquote>
          ))}
        </div>
      )}
      <p className="end-links">
        <a className="btn primary" href={hash(nextFlat?.key ?? 'end')}>
          {nextStage ? `Carry on to ${nextStage.title}` : 'Finish'}
        </a>
        <a className="btn" href={hash('read')}>
          Read your writing
        </a>
        <a className="btn" href="#/">
          Back to home
        </a>
      </p>
    </main>
  )
}
