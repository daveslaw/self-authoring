import type { ExerciseData, ExerciseDefinition, Item } from '../shared/types.ts'
import { isDone, isSkipped, type FlatStep } from './engine.ts'

interface Props {
  definition: ExerciseDefinition
  data: ExerciseData
  flat: FlatStep[]
  currentKey: string
  hrefFor: (key: string) => string
  onOpenBackground: (stageId: string) => void
  onNavigate: () => void
}

type Entry = { kind: 'step'; f: FlatStep } | { kind: 'item'; item: Item; parts: FlatStep[] }

/** The whole Exercise at a glance: every Stage, Step and Loop Item (five dots per Item). */
export function StepMap({ definition, data, flat, currentKey, hrefFor, onOpenBackground, onNavigate }: Props) {
  const mark = (f: FlatStep) => (isDone(f, data) ? 'done' : isSkipped(f, data) ? 'skipped' : 'todo')
  return (
    <div className="map">
      {definition.stages.map((stage) => {
        const entries: Entry[] = []
        for (const f of flat.filter((x) => x.stage === stage)) {
          const last = entries[entries.length - 1]
          if (f.item && last?.kind === 'item' && last.item.id === f.item.id) last.parts.push(f)
          else entries.push(f.item ? { kind: 'item', item: f.item, parts: [f] } : { kind: 'step', f })
        }
        return (
          <section key={stage.id}>
            <h3>{stage.title}</h3>
            <ul>
              {entries.map((e) =>
                e.kind === 'step' ? (
                  <li key={e.f.key} className={e.f.key === currentKey ? 'current' : ''}>
                    <a href={hrefFor(e.f.key)} onClick={onNavigate}>
                      <span className={`dot ${mark(e.f)}`} aria-hidden />
                      {e.f.step.title}
                      {mark(e.f) === 'skipped' && <span className="mute"> · skipped</span>}
                    </a>
                  </li>
                ) : (
                  <li key={e.item.id} className="loop-item">
                    <span className="loop-title">{e.item.title}</span>
                    <span className="dots">
                      {e.parts.map((f) => (
                        <a
                          key={f.key}
                          href={hrefFor(f.key)}
                          onClick={onNavigate}
                          className={`dot ${mark(f)} ${f.key === currentKey ? 'current' : ''}`}
                          title={`${f.step.title}${mark(f) === 'skipped' ? ' (skipped)' : ''}`}
                          aria-label={`${e.item.title}: ${f.step.title}, ${mark(f)}`}
                        />
                      ))}
                    </span>
                  </li>
                ),
              )}
              {stage.background && (
                <li>
                  <button type="button" className="linklike" onClick={() => onOpenBackground(stage.id)}>
                    Background
                  </button>
                </li>
              )}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
