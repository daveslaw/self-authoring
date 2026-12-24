import type { SaveStatus } from './useAutosave.ts'

export function SaveStatusText({ status, hasContent, retry }: { status: SaveStatus; hasContent: boolean; retry: () => void }) {
  return (
    <span className={`status ${status}`}>
      {status === 'saved' && (hasContent ? 'Saved' : '')}
      {status === 'dirty' && 'Writing…'}
      {status === 'saving' && 'Saving…'}
      {status === 'error' && (
        <>
          Couldn’t save.{' '}
          <button type="button" className="linklike" onClick={retry}>
            Try again
          </button>
        </>
      )}
    </span>
  )
}
