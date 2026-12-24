import { useEffect, useRef, useState } from 'react'
import type { ResponseRecord } from '../shared/types.ts'
import { checkpointResponse, restoreResponse, saveResponse, saveResponseOnExit } from './api.ts'
import { countWords } from './engine.ts'
import { earlierVersions } from './reading.ts'
import { SaveStatusText } from './SaveStatusText.tsx'
import { useAutosave } from './useAutosave.ts'

interface Props {
  exerciseId: string
  respKey: string
  /** The Step's name, shown above the text. */
  title: string
  question?: string
  record: ResponseRecord | undefined
  /** Where the writing screen for this Step is, for "Continue here". */
  writeHref: string
  onSaved: (key: string, record: ResponseRecord) => void
}

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

/** A Response on a reading page: read it, edit it in place, look at earlier versions and restore one. */
export function ResponseBlock({ exerciseId, respKey, title, question, record, writeHref, onSaved }: Props) {
  const [editing, setEditing] = useState(false)
  const [showVersions, setShowVersions] = useState(false)
  const [restoreFailed, setRestoreFailed] = useState(false)
  const text = record?.text ?? ''
  const earlier = earlierVersions(record)

  const restore = async (index: number) => {
    try {
      onSaved(respKey, await restoreResponse(exerciseId, respKey, index))
      setShowVersions(false)
      setRestoreFailed(false)
    } catch {
      setRestoreFailed(true)
    }
  }

  return (
    <section className="rb">
      <h3 className="rb-title">{title}</h3>
      {question && <p className="rb-question">{question}</p>}
      {editing ? (
        <Editor exerciseId={exerciseId} respKey={respKey} initial={text} kept={record?.versions?.at(-1)?.text} onSaved={onSaved} onDone={() => setEditing(false)} />
      ) : text.trim() === '' ? (
        <p className="rb-empty">
          Not written yet.{' '}
          <a href={writeHref}>Continue here</a> or{' '}
          <button type="button" className="linklike" onClick={() => setEditing(true)}>
            write it here
          </button>
          .
        </p>
      ) : (
        <>
          <p className="rb-text">{text}</p>
          <p className="rb-actions">
            <button type="button" className="linklike" onClick={() => setEditing(true)}>
              Edit
            </button>
            {earlier.length > 0 && (
              <button type="button" className="linklike" onClick={() => setShowVersions((v) => !v)} aria-expanded={showVersions}>
                Earlier versions ({earlier.length})
              </button>
            )}
          </p>
        </>
      )}
      {showVersions && !editing && (
        <ol className="versions">
          {earlier.map(({ version, index }) => (
            <li key={index}>
              <p className="version-when">{when(version.savedAt)}</p>
              <p className="rb-text">{version.text}</p>
              <button type="button" className="linklike" onClick={() => restore(index)}>
                Restore this version
              </button>
            </li>
          ))}
          <li className="version-note">Restoring keeps the text it replaces as a version, so nothing is lost.</li>
          {restoreFailed && <li className="status error">Couldn’t restore that version. Try again.</li>}
        </ol>
      )}
    </section>
  )
}

function Editor({
  exerciseId,
  respKey,
  initial,
  kept,
  onSaved,
  onDone,
}: {
  exerciseId: string
  respKey: string
  initial: string
  /** The text of the latest earlier version, if any. */
  kept: string | undefined
  onSaved: (key: string, record: ResponseRecord) => void
  onDone: () => void
}) {
  const onSavedRef = useRef(onSaved)
  onSavedRef.current = onSaved
  // Whatever is there now is kept as a version before you change it, so editing never loses the original.
  useEffect(() => {
    if (initial.trim() !== '' && kept !== initial) {
      checkpointResponse(exerciseId, respKey).then((r) => onSavedRef.current(respKey, r), () => undefined)
    }
  }, [])
  const { value, change, status, flush, leave } = useAutosave({
    initial,
    save: async (v) => onSavedRef.current(respKey, await saveResponse(exerciseId, respKey, v)),
    saveOnExit: (v) => saveResponseOnExit(exerciseId, respKey, v),
    onLeave: async () => onSavedRef.current(respKey, await checkpointResponse(exerciseId, respKey)),
  })
  const words = countWords(value)
  return (
    <>
      <textarea
        className="response inline"
        value={value}
        onChange={(e) => change(e.target.value)}
        onBlur={leave}
        aria-label="Edit your writing"
        autoFocus
        spellCheck
      />
      <div className="meta" aria-live="polite">
        <SaveStatusText status={status} hasContent={value !== ''} retry={flush} />
        <span>
          {words} {words === 1 ? 'word' : 'words'}
        </span>
      </div>
      <p className="rb-actions">
        <button type="button" className="btn" onClick={onDone}>
          Done
        </button>
      </p>
    </>
  )
}
