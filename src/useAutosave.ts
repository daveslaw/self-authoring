import { useCallback, useEffect, useRef, useState } from 'react'

export type SaveStatus = 'saved' | 'dirty' | 'saving' | 'error'

interface Options<T> {
  initial: T
  /** Sends the value to the server. Saves run one at a time, in order. */
  save: (value: T) => Promise<void>
  /** Last-chance fire-and-forget save when the page is closing. */
  saveOnExit?: (value: T) => void
  delay?: number
}

/**
 * Autosave for one value: saves shortly after you stop changing it, when you leave the Step
 * (unmount), when the field loses focus (call flush), and when the page closes.
 */
export function useAutosave<T>({ initial, save, saveOnExit, delay = 700 }: Options<T>) {
  const [value, setValue] = useState(initial)
  const [status, setStatus] = useState<SaveStatus>('saved')

  const latest = useRef(initial)
  const lastSaved = useRef(JSON.stringify(initial))
  const timer = useRef<number>(undefined)
  const chain = useRef<Promise<unknown>>(Promise.resolve())
  const mounted = useRef(true)
  const saveRef = useRef(save)
  saveRef.current = save
  const exitRef = useRef(saveOnExit)
  exitRef.current = saveOnExit

  const flush = useCallback(() => {
    window.clearTimeout(timer.current)
    const sending = latest.current
    const sendingJson = JSON.stringify(sending)
    if (sendingJson === lastSaved.current) return
    if (mounted.current) setStatus('saving')
    chain.current = chain.current.then(async () => {
      try {
        await saveRef.current(sending)
        lastSaved.current = sendingJson
        if (!mounted.current) return
        if (JSON.stringify(latest.current) === sendingJson) setStatus('saved')
        else {
          setStatus('dirty')
          timer.current = window.setTimeout(flush, delay)
        }
      } catch {
        if (mounted.current) setStatus('error')
      }
    })
  }, [delay])

  useEffect(() => {
    mounted.current = true
    const onHide = () => {
      if (JSON.stringify(latest.current) !== lastSaved.current) exitRef.current?.(latest.current)
    }
    addEventListener('pagehide', onHide)
    return () => {
      removeEventListener('pagehide', onHide)
      flush() // leaving the Step saves whatever is pending
      mounted.current = false
    }
  }, [flush])

  const change = useCallback(
    (next: T | ((prev: T) => T)) => {
      const resolved = typeof next === 'function' ? (next as (p: T) => T)(latest.current) : next
      latest.current = resolved
      setValue(resolved)
      setStatus('dirty')
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(flush, delay)
    },
    [delay, flush],
  )

  return { value, change, status, flush }
}
