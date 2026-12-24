import { useCallback, useEffect, useRef, useState } from 'react'
import type { ResponseRecord, WriteStepDefinition } from '../shared/types.ts'
import { saveResponse, saveResponseOnExit } from './api.ts'
import { countWords } from './engine.ts'

type Status = 'saved' | 'dirty' | 'saving' | 'error'

interface Props {
  exerciseId: string
  step: WriteStepDefinition
  initialText: string
  onSaved: (stepId: string, record: ResponseRecord) => void
}

const SAVE_DELAY = 700
/** The prompt steps back while you type and returns after you pause (Writing experience). */
const PAUSE_DELAY = 1800

/** One Write step: a quiet page with autosave. Remounted for every Step (keyed by step id). */
export function WriteStep({ exerciseId, step, initialText, onSaved }: Props) {
  const [text, setText] = useState(initialText)
  const [status, setStatus] = useState<Status>('saved')
  const [typing, setTyping] = useState(false)

  const latest = useRef(initialText)
  const lastSaved = useRef(initialText)
  const saveTimer = useRef<number>(undefined)
  const pauseTimer = useRef<number>(undefined)
  const chain = useRef<Promise<unknown>>(Promise.resolve())
  const mounted = useRef(true)
  const onSavedRef = useRef(onSaved)
  onSavedRef.current = onSaved

  const flush = useCallback(() => {
    window.clearTimeout(saveTimer.current)
    if (latest.current === lastSaved.current) return
    const sending = latest.current
    if (mounted.current) setStatus('saving')
    chain.current = chain.current.then(async () => {
      try {
        const record = await saveResponse(exerciseId, step.id, sending)
        lastSaved.current = sending
        onSavedRef.current(step.id, record)
        if (!mounted.current) return
        if (latest.current === sending) setStatus('saved')
        else {
          setStatus('dirty')
          saveTimer.current = window.setTimeout(flush, SAVE_DELAY)
        }
      } catch {
        if (mounted.current) setStatus('error')
      }
    })
  }, [exerciseId, step.id])

  useEffect(() => {
    mounted.current = true
    const onUnload = () => {
      if (latest.current !== lastSaved.current) saveResponseOnExit(exerciseId, step.id, latest.current)
    }
    addEventListener('pagehide', onUnload)
    return () => {
      removeEventListener('pagehide', onUnload)
      window.clearTimeout(pauseTimer.current)
      flush() // leaving the Step saves whatever is pending
      mounted.current = false
    }
  }, [exerciseId, step.id, flush])

  const change = (value: string) => {
    setText(value)
    latest.current = value
    setStatus('dirty')
    window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(flush, SAVE_DELAY)
    setTyping(true)
    window.clearTimeout(pauseTimer.current)
    pauseTimer.current = window.setTimeout(() => setTyping(false), PAUSE_DELAY)
  }

  const words = countWords(text)
  return (
    <section className={`write ${typing ? 'typing' : ''}`}>
      <header className="prompt">
        <h1 className="question">{step.question}</h1>
        {step.hints && step.hints.length > 0 && <p className="hints">{step.hints.join(' ')}</p>}
      </header>
      <textarea
        className="response"
        value={text}
        onChange={(e) => change(e.target.value)}
        onBlur={flush}
        placeholder="Start anywhere…"
        aria-label={step.question}
        autoFocus
        spellCheck
      />
      <div className="meta" aria-live="polite">
        <span className={`status ${status}`}>
          {status === 'saved' && (text ? 'Saved' : '')}
          {status === 'dirty' && 'Writing…'}
          {status === 'saving' && 'Saving…'}
          {status === 'error' && (
            <>
              Couldn’t save.{' '}
              <button type="button" className="linklike" onClick={flush}>
                Try again
              </button>
            </>
          )}
        </span>
        <span>
          {words} {words === 1 ? 'word' : 'words'}
        </span>
      </div>
    </section>
  )
}
