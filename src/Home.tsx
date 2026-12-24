import { useEffect, useState } from 'react'
import type { ExercisePayload, ExerciseSummary, Settings } from '../shared/types.ts'
import { loadExercise, loadSettings, saveSettings } from './api.ts'
import { describeTime } from './engine.ts'
import { chooseNext, pathOrder, statusOf, type Status } from './home.ts'
import { buildIcs } from './ics.ts'
import { writtenEntries } from './reading.ts'
import { Revisit, type RevisitEntry } from './Revisit.tsx'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const href = (id: string, rest = '') => `#/${encodeURIComponent(id)}${rest}`

const timeText = (s: Status['left']) => (s.minutes > 0 ? describeTime(s) : '')

/** Home: one "next thing" card, the four Exercises as a suggested path, a Revisit strip, and reminders. */
export function Home({ exercises }: { exercises: ExerciseSummary[] }) {
  const [loaded, setLoaded] = useState<ExercisePayload[] | null>(null)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    Promise.all([Promise.all(exercises.map((e) => loadExercise(e.id))), loadSettings()]).then(
      ([payloads, s]) => {
        setLoaded(payloads)
        setSettings(s)
      },
      () => setFailed(true),
    )
  }, [exercises])

  if (failed) return <main className="page narrow"><h1 className="question">Couldn’t open your Exercises</h1><p className="hints">Check that the server is running, then reload.</p></main>
  if (!loaded || !settings) return null

  const statuses = loaded.map((p) => statusOf(p.definition, p.data))
  const ordered = pathOrder(statuses, settings.pastFirst)
  const next = chooseNext(ordered)
  const entries: RevisitEntry[] = loaded.flatMap((p) =>
    writtenEntries(p.definition, p.data).map((w) => ({
      ...w,
      from: loaded.length > 1 ? p.definition.title : undefined,
      href: w.item ? href(p.definition.id, `/read/${encodeURIComponent(w.item.id)}`) : href(p.definition.id, `/${encodeURIComponent(w.key)}`),
    })),
  )

  const setPastFirst = async (pastFirst: boolean) => {
    const prev = settings
    setSettings({ ...settings, pastFirst })
    try {
      setSettings(await saveSettings({ ...settings, pastFirst }))
    } catch {
      setSettings(prev)
    }
  }

  return (
    <main className="page home">
      <h1 className="home-title">Your writing</h1>

      <section className="next-card" aria-label="Next thing">
        {next.kind === 'look-back' ? (
          <>
            <p className="next-kicker">Take a look back</p>
            <h2>You’ve finished every Exercise.</h2>
            <p className="hints">Everything you wrote is below, one click away. Nothing is locked: you can change any of it.</p>
          </>
        ) : (
          <>
            <p className="next-kicker">{next.kind === 'continue' ? 'Pick up where you left off' : 'A good place to begin'}</p>
            <h2>{next.status.title}</h2>
            {next.kind === 'continue' ? (
              <>
                {next.status.resumeAt && <p className="next-at">Next: {next.status.resumeAt}</p>}
                <div className="bar" role="img" aria-label={`${next.status.stopsDone} of ${next.status.stopsTotal} stops done`}>
                  <span style={{ width: `${(100 * next.status.stopsDone) / Math.max(1, next.status.stopsTotal)}%` }} />
                </div>
                {timeText(next.status.left) && <p className="mute">{timeText(next.status.left)} left</p>}
              </>
            ) : (
              <>
                {next.status.description && <p className="hints">{next.status.description}</p>}
                {timeText(next.status.whole) && <p className="mute">{timeText(next.status.whole)}, in as many sittings as you like</p>}
              </>
            )}
            <p>
              <a className="btn primary" href={href(next.status.id)}>
                {next.kind === 'continue' ? 'Continue' : 'Begin'}
              </a>
            </p>
          </>
        )}
      </section>

      <section aria-labelledby="path-h">
        <div className="path-head">
          <h2 id="path-h">The path</h2>
          <label className="toggle">
            <input type="checkbox" checked={settings.pastFirst} onChange={(e) => setPastFirst(e.target.checked)} /> Past first
          </label>
        </div>
        <p className="mute path-note">A suggested order. You can start any Exercise at any time.</p>
        <ol className="path">
          {ordered.map((s) => {
            const isNext = next.kind !== 'look-back' && next.status.id === s.id
            return (
              <li key={s.id} className={`pin-row ${s.state} ${isNext ? 'is-next' : ''}`}>
                <span className="pin" aria-hidden="true">{s.state === 'finished' ? '✓' : ''}</span>
                <div className="pin-body">
                  <b>{s.title}</b>
                  {s.description && <span>{s.description}</span>}
                  <small>
                    {s.state === 'finished'
                      ? 'Finished'
                      : s.state === 'started'
                        ? `In progress · ${timeText(s.left) ? `${timeText(s.left)} left` : 'nearly there'}`
                        : timeText(s.whole)}
                  </small>
                </div>
                <div className="pin-actions">
                  {s.state === 'finished' ? (
                    <a className="btn" href={href(s.id, '/read')}>Read your writing</a>
                  ) : (
                    <>
                      <a className="btn" href={href(s.id)}>{s.state === 'started' ? 'Continue' : 'Begin'}</a>
                      {s.anyWritten && <a className="quiet small" href={href(s.id, '/read')}>Read your writing</a>}
                    </>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      </section>

      {entries.length > 0 && <Revisit entries={entries} />}

      <Reminders settings={settings} onSettings={setSettings} />
    </main>
  )
}

function Reminders({ settings, onSettings }: { settings: Settings; onSettings: (s: Settings) => void }) {
  const [days, setDays] = useState<number[]>(settings.reminder?.days ?? [])
  const [time, setTime] = useState(settings.reminder?.time ?? '19:00')
  const [error, setError] = useState(false)

  const toggle = (d: number) => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]))

  const download = async () => {
    try {
      onSettings(await saveSettings({ ...settings, reminder: { days, time } }))
      const ics = buildIcs({ days, time, url: `${location.origin}/` })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
      a.download = 'writing-reminder.ics'
      a.click()
      URL.revokeObjectURL(a.href)
      setError(false)
    } catch {
      setError(true)
    }
  }
  const turnOff = async () => {
    try {
      onSettings(await saveSettings({ ...settings, reminder: null }))
      setDays([])
      setError(false)
    } catch {
      setError(true)
    }
  }

  return (
    <details className="reminders" open={settings.reminder !== null}>
      <summary>Reminders</summary>
      <p className="mute">
        This makes a repeating event for your own calendar app, which does the reminding. The app can’t send reminders itself, and
        the event only opens it again. Optional.
      </p>
      <fieldset>
        <legend className="mute small">Days</legend>
        <div className="days">
          {DAYS.map((name, d) => (
            <label key={d} className={days.includes(d) ? 'on' : ''}>
              <input type="checkbox" checked={days.includes(d)} onChange={() => toggle(d)} /> {name}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="remind-row">
        <label>
          Time <input type="time" value={time} onChange={(e) => setTime(e.target.value)} required />
        </label>
        <button type="button" className="btn" onClick={download} disabled={days.length === 0 || !time}>
          Download reminder
        </button>
        {settings.reminder && (
          <button type="button" className="linklike" onClick={turnOff}>
            Forget this reminder
          </button>
        )}
      </p>
      {settings.reminder && <p className="mute small">Remove the event from your calendar app if you no longer want it.</p>}
      {error && <p className="status error">Couldn’t save that. Try again.</p>}
    </details>
  )
}
