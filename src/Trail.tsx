import type { StageDefinition } from '../shared/types.ts'
import { describeTime, type FlatStep, type Stop, type TimeLeft } from './engine.ts'

interface Props {
  stages: StageDefinition[]
  stops: Stop[]
  current: FlatStep
  timeLeft: TimeLeft
  skippedCount: number
  firstSkippedHref: string | null
  hrefFor: (key: string) => string
  readHref: string
  homeHref: string
  onOpenMap: () => void
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Slim, always visible: a milestone per Stage, one stop per Step (a Loop: one per Item). */
export function Trail({ stages, stops, current, timeLeft, skippedCount, firstSkippedHref, hrefFor, readHref, homeHref, onOpenMap }: Props) {
  const groups = stages.map((stage) => ({ stage, stops: stops.filter((s) => s.stage === stage) })).filter((g) => g.stops.length > 0)
  const here = groups.find((g) => g.stage === current.stage)
  const place = here ? here.stops.findIndex((s) => s.keys.includes(current.key)) + 1 : 0
  const item = current.loop && current.item ? `${cap(current.loop.itemName)} ${current.loop.position + 1}, ` : ''

  return (
    <nav className="trail" aria-label="Your progress">
      <div className="trail-bar">
        {groups.map((g) => (
          <div key={g.stage.id} className={`trail-stage ${g.stage === current.stage ? 'here' : ''}`} style={{ flexGrow: g.stops.length }}>
            <div className="trail-stops">
              {g.stops.map((s) => (
                <a
                  key={s.key}
                  href={hrefFor(s.key)}
                  className={`stop ${s.state} ${s.keys.includes(current.key) ? 'current' : ''}`}
                  title={`${s.label}${s.state === 'skipped' ? ' (skipped)' : ''}`}
                  aria-label={`${s.label}, ${s.state === 'done' ? 'done' : s.state === 'skipped' ? 'skipped' : 'not done'}`}
                  aria-current={s.keys.includes(current.key) ? 'step' : undefined}
                />
              ))}
            </div>
            <span className="trail-name">{g.stage.title}</span>
          </div>
        ))}
      </div>
      <div className="trail-caption">
        <span>
          {item}stop {place} of {here?.stops.length}
          {skippedCount > 0 && firstSkippedHref && (
            <>
              {' · '}
              <a className="quiet" href={firstSkippedHref}>
                {skippedCount} {skippedCount === 1 ? 'step' : 'steps'} skipped
              </a>
            </>
          )}
        </span>
        <span>
          {timeLeft.minutes > 0 ? `${describeTime(timeLeft)} left` : ''}
          <a className="linklike" href={homeHref}>
            Home
          </a>
          <a className="linklike" href={readHref}>
            Read your writing
          </a>
          <button type="button" className="linklike" onClick={onOpenMap}>
            Step map
          </button>
        </span>
      </div>
    </nav>
  )
}
