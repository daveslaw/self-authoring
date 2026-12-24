import { useRef, useState } from 'react'
import type { Item, ResponseRecord, WriteStepDefinition } from '../shared/types.ts'
import { checkpointResponse, saveResponse, saveResponseOnExit } from './api.ts'
import { countWords } from './engine.ts'
import { SaveStatusText } from './SaveStatusText.tsx'
import { useAutosave } from './useAutosave.ts'

interface Props {
  exerciseId: string
  step: WriteStepDefinition
  /** "stepId" or, inside a Loop, "stepId@itemId". */
  responseKey: string
  initialText: string
  /** For a Step inside a Loop: the Item it is about. */
  about?: { label: string; item: Item }
  onSaved: (key: string, record: ResponseRecord) => void
}

/** The prompt steps back while you type and returns after you pause (Writing experience). */
const PAUSE_DELAY = 1800

/** One Write step: a quiet page with autosave. Remounted for every stop (keyed by response key). */
export function WriteStep({ exerciseId, step, responseKey, initialText, about, onSaved }: Props) {
  const [typing, setTyping] = useState(false)
  const pauseTimer = useRef<number>(undefined)
  const onSavedRef = useRef(onSaved)
  onSavedRef.current = onSaved

  const { value: text, change, status, flush } = useAutosave({
    initial: initialText,
    save: async (v) => onSavedRef.current(responseKey, await saveResponse(exerciseId, responseKey, v)),
    saveOnExit: (v) => saveResponseOnExit(exerciseId, responseKey, v),
    onLeave: async () => onSavedRef.current(responseKey, await checkpointResponse(exerciseId, responseKey)),
  })

  const onChange = (value: string) => {
    change(value)
    setTyping(true)
    window.clearTimeout(pauseTimer.current)
    pauseTimer.current = window.setTimeout(() => setTyping(false), PAUSE_DELAY)
  }

  const words = countWords(text)
  return (
    <section className={`write ${typing ? 'typing' : ''}`}>
      <header className="prompt">
        {about && (
          <p className="about">
            {about.label}: <strong>{about.item.title}</strong>
            {about.item.text && <span className="about-text"> — {about.item.text}</span>}
          </p>
        )}
        <h1 className="question">{step.question}</h1>
        {step.hints && step.hints.length > 0 && <p className="hints">{step.hints.join(' ')}</p>}
      </header>
      <textarea
        className={`response ${step.singleLine ? 'single' : ''}`}
        value={text}
        onChange={(e) => onChange(e.target.value)}
        onBlur={flush}
        placeholder={step.singleLine ? 'A few words…' : 'Start anywhere…'}
        aria-label={step.question}
        rows={step.singleLine ? 1 : undefined}
        autoFocus
        spellCheck
      />
      <div className="meta" aria-live="polite">
        <SaveStatusText status={status} hasContent={text !== ''} retry={flush} />
        <span>
          {words} {words === 1 ? 'word' : 'words'}
        </span>
      </div>
    </section>
  )
}
