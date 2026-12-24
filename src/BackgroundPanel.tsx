import type { StageDefinition } from '../shared/types.ts'

interface Props {
  stage: StageDefinition
  /** null shows the contents list. */
  pageId: string | null
  onPage: (id: string | null) => void
}

/** Optional fuller reading for a Stage: a contents list, then one page at a time. Never required. */
export function BackgroundPanel({ stage, pageId, onPage }: Props) {
  const pages = stage.background?.pages ?? []
  const page = pages.find((p) => p.id === pageId)
  if (!page) {
    return (
      <div className="bg">
        <p className="mute">Fuller reading for “{stage.title}”. None of it is required.</p>
        <ul className="bg-list">
          {pages.map((p) => (
            <li key={p.id}>
              <button type="button" className="linklike big" onClick={() => onPage(p.id)}>
                {p.title}
              </button>
            </li>
          ))}
        </ul>
      </div>
    )
  }
  return (
    <div className="bg">
      <button type="button" className="linklike" onClick={() => onPage(null)}>
        ← All background
      </button>
      <h3>{page.title}</h3>
      {page.paragraphs.map((t, i) => (
        <p key={i}>{t}</p>
      ))}
    </div>
  )
}
