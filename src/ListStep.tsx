import { useEffect, useRef, useState } from 'react'
import type { ExerciseData, Item, ListStepDefinition } from '../shared/types.ts'
import { saveItems, saveItemsOnExit } from './api.ts'
import { SaveStatusText } from './SaveStatusText.tsx'
import { useAutosave } from './useAutosave.ts'

interface Props {
  exerciseId: string
  step: ListStepDefinition
  /** The step id, or inside a Loop "stepId@itemId": where these Items are saved. */
  stepKey: string
  /** Inside a Loop: what these Items belong to, shown above the question. */
  about?: string
  savedItems: Item[]
  onData: (data: ExerciseData) => void
}

const article = (word: string) => (/^[aeiou]/i.test(word) ? 'an' : 'a')
const newItem = (): Item => ({ id: crypto.randomUUID(), title: '' })

/** Start with the minimum number of empty rows, so you can see what is expected. */
function withBlankRows(items: Item[], min: number): Item[] {
  const rows = [...items]
  while (rows.filter((i) => !i.setAside).length < min) rows.push(newItem())
  return rows
}

/** A List step: you create several Items of your own, between a minimum and a maximum. */
export function ListStep({ exerciseId, step, stepKey, about, savedItems, onData }: Props) {
  const onDataRef = useRef(onData)
  onDataRef.current = onData

  const { value: items, change, status, flush } = useAutosave<Item[]>({
    initial: withBlankRows(savedItems, step.min),
    save: async (v) => onDataRef.current(await saveItems(exerciseId, stepKey, v)),
    saveOnExit: (v) => saveItemsOnExit(exerciseId, stepKey, v),
  })
  const [focusId, setFocusId] = useState<string | null>(null)
  const focusRef = useRef<HTMLInputElement>(null)
  useEffect(() => focusRef.current?.focus(), [focusId])

  const rows = items.filter((i) => !i.setAside)
  const aside = items.filter((i) => i.setAside)
  const titled = rows.filter((i) => i.title.trim() !== '').length
  const { singular, plural } = step.itemName
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

  const edit = (id: string, patch: Partial<Item>) =>
    change((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)))
  const add = () => {
    const item = newItem()
    setFocusId(item.id)
    change((prev) => [...prev, item])
  }
  /** Removing an Item sets it aside: its writing is kept and returns if the Item does. */
  const remove = (item: Item) =>
    change((prev) =>
      item.title.trim() === '' ? prev.filter((i) => i.id !== item.id) : prev.map((i) => (i.id === item.id ? { ...i, setAside: true } : i)),
    )
  const deleteForGood = (item: Item) => {
    if (confirm(`Delete “${item.title}” and everything you wrote about it? This can’t be undone.`)) {
      change((prev) => prev.filter((i) => i.id !== item.id))
    }
  }

  return (
    <section className="list">
      <header className="prompt">
        {about && <p className="about">{about}</p>}
        <h1 className="question">{step.question}</h1>
        {step.hints && step.hints.length > 0 && <p className="hints">{step.hints.join(' ')}</p>}
      </header>

      <ol className="rows">
        {rows.map((item, n) => (
          <li key={item.id} className="row">
            <label className="row-label" htmlFor={`t-${item.id}`}>
              {cap(singular)} {n + 1}
            </label>
            <input
              id={`t-${item.id}`}
              ref={item.id === focusId ? focusRef : undefined}
              className="row-title"
              value={item.title}
              onChange={(e) => edit(item.id, { title: e.target.value })}
              onBlur={flush}
              placeholder={`${article(singular)} ${singular}, in a few words`}
              maxLength={200}
            />
            {step.withText && (
              <textarea
                className="row-text"
                value={item.text ?? ''}
                onChange={(e) => edit(item.id, { text: e.target.value })}
                onBlur={flush}
                placeholder={step.textLabel ?? 'Say a little more (optional)'}
                aria-label={`About ${singular} ${n + 1}`}
                rows={step.textLabel ? 4 : 2}
              />
            )}
            <button type="button" className="linklike small" onClick={() => remove(item)}>
              Set aside
            </button>
          </li>
        ))}
      </ol>

      <div className="list-foot">
        {rows.length < step.max ? (
          <button type="button" className="btn" onClick={add}>
            Add {article(singular)} {singular}
          </button>
        ) : (
          <span className="mute">That’s the most you can have ({step.max}).</span>
        )}
        <span className="mute">
          {titled} {titled === 1 ? singular : plural}, at least {step.min}
        </span>
      </div>

      {aside.length > 0 && (
        <div className="aside">
          <h2>Set aside</h2>
          <p className="mute">What you wrote about these is kept. Restore one and it all comes back.</p>
          <ul>
            {aside.map((item) => (
              <li key={item.id}>
                <span>{item.title}</span>
                <button
                  type="button"
                  className="linklike"
                  disabled={rows.length >= step.max}
                  title={rows.length >= step.max ? `Set another ${singular} aside first` : undefined}
                  onClick={() => edit(item.id, { setAside: false })}
                >
                  Restore
                </button>
                <button type="button" className="linklike danger" onClick={() => deleteForGood(item)}>
                  Delete for good
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="meta" aria-live="polite">
        <SaveStatusText status={status} hasContent={items.some((i) => i.title !== '')} retry={flush} />
        <span />
      </div>
    </section>
  )
}
