import { useRef, useState } from 'react'
import type { ExerciseData, Item, PickStepDefinition } from '../shared/types.ts'
import { saveItems, saveItemsOnExit } from './api.ts'
import { SaveStatusText } from './SaveStatusText.tsx'
import { useAutosave } from './useAutosave.ts'

interface Props {
  exerciseId: string
  step: PickStepDefinition
  savedItems: Item[]
  /** The choices, in groups: a Catalog, or the Items of earlier steps. */
  groups: { title?: string; items: Item[] }[]
  onData: (data: ExerciseData) => void
}

/** A Pick step: tick Items from a Catalog or from earlier Items, between a minimum and a maximum. */
export function PickStep({ exerciseId, step, savedItems, groups, onData }: Props) {
  const onDataRef = useRef(onData)
  onDataRef.current = onData
  const { value: items, change, status, flush } = useAutosave<Item[]>({
    initial: savedItems,
    delay: 400,
    save: async (v) => onDataRef.current(await saveItems(exerciseId, step.id, v)),
    saveOnExit: (v) => saveItemsOnExit(exerciseId, step.id, v),
  })
  const [own, setOwn] = useState('')

  const chosen = items.filter((i) => !i.setAside)
  const isChosen = (id: string) => chosen.some((i) => i.id === id)
  const full = chosen.length >= step.max
  const offered = new Set(groups.flatMap((g) => g.items.map((i) => i.id)))
  // Things you added yourself, and choices whose source has since changed, stay visible so nothing is lost.
  const extra = items.filter((i) => !offered.has(i.id))
  const { singular, plural } = step.itemName

  const toggle = (item: Item) =>
    change((prev) => {
      const saved = prev.find((i) => i.id === item.id)
      if (!saved) return [...prev, { id: item.id, title: item.title }]
      return prev.map((i) => (i.id === item.id ? { ...i, setAside: !i.setAside || undefined } : i))
    })

  const addOwn = () => {
    const title = own.trim()
    if (!title || full) return
    change((prev) => [...prev, { id: crypto.randomUUID(), title }])
    setOwn('')
  }

  const row = (item: Item) => (
    <li key={item.id}>
      <label className={isChosen(item.id) ? 'on' : ''}>
        <input type="checkbox" checked={isChosen(item.id)} disabled={full && !isChosen(item.id)} onChange={() => toggle(item)} />
        <span>{item.title}</span>
      </label>
    </li>
  )

  return (
    <section className="pick">
      <header className="prompt">
        <h1 className="question">{step.question}</h1>
        {step.hints && step.hints.length > 0 && <p className="hints">{step.hints.join(' ')}</p>}
      </header>

      <p className="pick-count" aria-live="polite">
        {chosen.length} of {step.min}–{step.max} selected
        {chosen.length < step.min && <span className="mute"> · at least {step.min} {step.min === 1 ? singular : plural} to finish this step</span>}
        {full && <span className="mute"> · that’s the most ({step.max}); untick one to choose another</span>}
      </p>

      {groups.length === 0 && extra.length === 0 && (
        <p className="notice">There’s nothing to choose from yet. Go back and add some first.</p>
      )}
      {groups.map((g, n) => (
        <fieldset key={`${g.title ?? ''}-${n}`} className="choices">
          {g.title && <legend>{g.title}</legend>}
          <ul>{g.items.map(row)}</ul>
        </fieldset>
      ))}
      {extra.length > 0 && (
        <fieldset className="choices">
          <legend>{step.allowOwn ? 'Added by you' : 'Chosen earlier'}</legend>
          <ul>{extra.map(row)}</ul>
        </fieldset>
      )}

      {step.allowOwn && (
        <div className="own">
          <label htmlFor="own-entry" className="mute small">
            Something missing? Add your own.
          </label>
          <div className="own-row">
            <input
              id="own-entry"
              className="row-title"
              value={own}
              maxLength={200}
              onChange={(e) => setOwn(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addOwn()}
              placeholder={`Your own ${singular}`}
              disabled={full}
            />
            <button type="button" className="btn" onClick={addOwn} disabled={!own.trim() || full}>
              Add
            </button>
          </div>
        </div>
      )}

      <div className="meta" aria-live="polite">
        <SaveStatusText status={status} hasContent={items.length > 0} retry={flush} />
        <span />
      </div>
    </section>
  )
}
