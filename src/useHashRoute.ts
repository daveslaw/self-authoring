import { useEffect, useState } from 'react'

/** The place in the app, kept in the URL hash so reload and the browser's Back button work: #/<exercise>/<step>. */
export interface Route {
  exerciseId: string | null
  stepId: string | null
  /** A third part: the Item on an Item page (#/<exercise>/read/<item>). */
  sub?: string | null
}

const parse = (): Route => {
  const [exerciseId, stepId, sub] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent)
  return { exerciseId: exerciseId || null, stepId: stepId || null, sub: sub || null }
}

export function useHashRoute(): [Route, (r: Route, replace?: boolean) => void] {
  const [route, setRoute] = useState(parse)
  useEffect(() => {
    const on = () => setRoute(parse())
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  const go = (r: Route, replace = false) => {
    const hash = r.exerciseId ? `#/${encodeURIComponent(r.exerciseId)}${r.stepId ? `/${encodeURIComponent(r.stepId)}` : ''}${r.stepId && r.sub ? `/${encodeURIComponent(r.sub)}` : ''}` : '#/'
    if (replace) {
      history.replaceState(null, '', hash)
      setRoute(parse())
    } else location.hash = hash
  }
  return [route, go]
}
