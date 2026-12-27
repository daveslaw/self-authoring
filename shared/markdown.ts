import { flattenSteps } from './flatten.ts'
import { activeItems, orderedItems } from './definition.ts'
import type { ExerciseData, ExerciseDefinition, Item } from './types.ts'

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

const bullets = (items: Item[], empty: string) =>
  items.length ? items.map((i) => `- ${i.title}${i.text ? `: ${i.text.replace(/\n+/g, ' ')}` : ''}`).join('\n') : empty

/** Everything you wrote in one Exercise as a Markdown document, generated on demand from the saved data. */
export function toMarkdown(def: ExerciseDefinition, data: ExerciseData): string {
  const flat = flattenSteps(def, data)
  const out: string[] = [`# ${def.title}`]
  const written = (key: string) => data.responses[key]?.text.trim() || '_Not written yet._'

  for (const stage of def.stages) {
    out.push(`## ${stage.title}`)
    let lastItem: string | undefined
    for (const f of flat.filter((x) => x.stage === stage)) {
      const { step } = f
      if (step.kind === 'guide') continue
      if (f.item && f.loop) {
        if (lastItem !== f.item.id) {
          lastItem = f.item.id
          out.push(`### ${cap(f.loop.itemName)} ${f.loop.position + 1}: ${f.item.title}${f.parent ? ` (${f.parent.title})` : ''}`)
          if (f.item.text) out.push(`> ${f.item.text.replace(/\n+/g, ' ')}`)
        }
        out.push(`#### ${step.title}`, step.kind === 'write' ? written(f.key) : bullets(activeItems(data, f.key), '_Nothing here yet._'))
        continue
      }
      lastItem = undefined
      if (step.kind === 'write') out.push(`### ${step.title}`, written(f.key))
      else if (step.kind === 'list' || step.kind === 'pick') {
        out.push(`### ${step.title}`, bullets(activeItems(data, f.key), '_Nothing here yet._'))
      } else if (step.kind === 'order') {
        const items = orderedItems(def, data, step.id)
        out.push(`### ${step.title}`, items.length ? items.map((i, n) => `${n + 1}. ${i.title}`).join('\n') : '_Not ordered yet._')
      }
    }
  }
  return out.join('\n\n') + '\n'
}
