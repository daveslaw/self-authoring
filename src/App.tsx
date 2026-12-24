import { useCallback, useEffect, useState } from 'react'
import type { ExercisePayload, ExerciseSummary, ResponseRecord } from '../shared/types.ts'
import { listExercises, loadExercise } from './api.ts'
import { flattenSteps, resumeStepId } from './engine.ts'
import { useHashRoute } from './useHashRoute.ts'
import { WriteStep } from './WriteStep.tsx'

export function App() {
  const [route, go] = useHashRoute()
  const [exercises, setExercises] = useState<ExerciseSummary[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    listExercises().then(setExercises, () => setFailed(true))
  }, [])

  // Slice 1 has no Home yet: with a single Exercise, open it straight away.
  useEffect(() => {
    if (exercises?.length === 1 && !route.exerciseId) go({ exerciseId: exercises[0].id, stepId: null }, true)
  }, [exercises, route.exerciseId])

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
  if (!route.exerciseId) {
    return (
      <main className="page narrow">
        <h1 className="question">Choose an Exercise</h1>
        <ul className="plain">
          {exercises.map((e) => (
            <li key={e.id}>
              <a className="btn" href={`#/${encodeURIComponent(e.id)}`}>
                {e.title}
              </a>
            </li>
          ))}
        </ul>
      </main>
    )
  }
  return <ExerciseScreen key={route.exerciseId} id={route.exerciseId} stepId={route.stepId} go={go} />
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
  stepId: string | null
  go: ReturnType<typeof useHashRoute>[1]
}

function ExerciseScreen({ id, stepId, go }: ExerciseProps) {
  const [payload, setPayload] = useState<ExercisePayload | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    loadExercise(id).then(setPayload, () => setFailed(true))
  }, [id])

  const onSaved = useCallback((step: string, record: ResponseRecord) => {
    setPayload((p) => p && { ...p, data: { ...p.data, responses: { ...p.data.responses, [step]: record } } })
  }, [])

  // Opening the Exercise lands on the first Step not Done.
  const flat = payload ? flattenSteps(payload.definition) : []
  const resumeId = payload ? (resumeStepId(payload.definition, payload.data) ?? flat[flat.length - 1]?.step.id) : null
  useEffect(() => {
    if (payload && !stepId && resumeId) go({ exerciseId: id, stepId: resumeId }, true)
  }, [payload, stepId, resumeId])

  if (failed) return <Message title="Couldn’t open this Exercise">Check that the server is running, then reload.</Message>
  if (!payload) return null

  const { definition, data } = payload
  if (stepId === 'end') {
    const last = flat[flat.length - 1]
    return (
      <main className="page narrow">
        <h1 className="question">That’s the end of this part for now</h1>
        <p className="hints">Everything you wrote is saved. More of {definition.title} is on its way.</p>
        <p>
          <a className="btn" href={`#/${id}/${last.step.id}`}>
            Back to the last step
          </a>
        </p>
      </main>
    )
  }

  const at = flat.find((f) => f.step.id === stepId)
  if (!at) return null
  const prev = flat[at.index - 1]
  const next = flat[at.index + 1]
  const stageSteps = at.stage.steps.length

  return (
    <div className="shell">
      <main className="card">
        <WriteStep
          key={at.step.id}
          exerciseId={id}
          step={at.step}
          initialText={data.responses[at.step.id]?.text ?? ''}
          onSaved={onSaved}
        />
        <nav className="nav">
          {prev ? (
            <a className="btn" href={`#/${id}/${prev.step.id}`}>
              Back
            </a>
          ) : (
            <span />
          )}
          <a className="btn primary" href={`#/${id}/${next ? next.step.id : 'end'}`}>
            Next
          </a>
        </nav>
      </main>
      <aside className="margin" aria-label="Where you are">
        <p className="here">
          <b>
            {at.stage.title} · {at.indexInStage + 1} of {stageSteps}
          </b>
          {at.step.title}
        </p>
        {at.step.suggestedMinutes && (
          <p>
            <b>About {at.step.suggestedMinutes} min</b>
            suggested for this step
          </p>
        )}
      </aside>
    </div>
  )
}
