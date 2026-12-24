import { useEffect, useRef } from 'react'
import type { ExerciseData, Item, OrderStepDefinition } from '../shared/types.ts'
import { saveOrder } from './api.ts'
import { SaveStatusText } from './SaveStatusText.tsx'
import { useAutosave } from './useAutosave.ts'

interface Props {
  exerciseId: string
  step: OrderStepDefinition
  /** The Items in their current order (your saved order, then any not yet placed). */
  items: Item[]
  hasSavedOrder: boolean
  onData: (data: ExerciseData) => void
  /** Lets the screen run this before moving to the next Step. */
  registerBeforeNext: (fn: (() => Promise<void>) | null) => void
}

/** An Order step: put the Items in priority order, most important first. */
export function OrderStep({ exerciseId, step, items, hasSavedOrder, onData, registerBeforeNext }: Props) {
  const byId = new Map(items.map((i) => [i.id, i]))
  const onDataRef = useRef(onData)
  onDataRef.current = onData
  const saved = useRef(hasSavedOrder)

  const { value: order, change, status, flush } = useAutosave<string[]>({
    initial: items.map((i) => i.id),
    delay: 300,
    save: async (v) => {
      onDataRef.current(await saveOrder(exerciseId, step.id, v))
      saved.current = true
    },
  })

  // Moving on from this Step confirms the order even if you didn't change it.
  const orderRef = useRef(order)
  orderRef.current = order
  useEffect(() => {
    registerBeforeNext(async () => {
      if (!saved.current) {
        onDataRef.current(await saveOrder(exerciseId, step.id, orderRef.current))
        saved.current = true
      } else flush()
    })
    return () => registerBeforeNext(null)
  }, [exerciseId, step.id, flush, registerBeforeNext])

  const move = (from: number, by: -1 | 1) =>
    change((prev) => {
      const to = from + by
      if (to < 0 || to >= prev.length) return prev
      const next = [...prev]
      ;[next[from], next[to]] = [next[to], next[from]]
      return next
    })

  return (
    <section className="order">
      <header className="prompt">
        <h1 className="question">{step.question}</h1>
        {step.hints && step.hints.length > 0 && <p className="hints">{step.hints.join(' ')}</p>}
      </header>
      {order.length === 0 ? (
        <p className="notice">There’s nothing to put in order yet. Go back and add some first.</p>
      ) : (
        <ol className="ranking">
          {order.map((id, n) => (
            <li key={id}>
              <span className="rank">{n + 1}</span>
              <span className="rank-title">{byId.get(id)?.title}</span>
              <button type="button" className="icon" aria-label={`Move “${byId.get(id)?.title}” up`} disabled={n === 0} onClick={() => move(n, -1)}>
                ▲
              </button>
              <button type="button" className="icon" aria-label={`Move “${byId.get(id)?.title}” down`} disabled={n === order.length - 1} onClick={() => move(n, 1)}>
                ▼
              </button>
            </li>
          ))}
        </ol>
      )}
      <div className="meta" aria-live="polite">
        <SaveStatusText status={status} hasContent retry={flush} />
        <span />
      </div>
    </section>
  )
}
