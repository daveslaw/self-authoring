import type { GuideStepDefinition } from '../shared/types.ts'

/** Coaching text; asks for nothing. Moving past it (Next) marks it seen, handled by the screen. */
export function GuideStep({ step }: { step: GuideStepDefinition }) {
  return (
    <section className="guide">
      <h1 className="question">{step.heading}</h1>
      {step.paragraphs.map((p, i) => (
        <p key={i} className="guide-text">
          {p}
        </p>
      ))}
    </section>
  )
}
