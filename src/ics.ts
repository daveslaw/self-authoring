const CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const p = (n: number) => String(n).padStart(2, '0')
const stamp = (d: Date) => `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`

export interface ReminderInput {
  /** 0 (Sunday) to 6. */
  days: number[]
  /** "HH:MM", in your own time. */
  time: string
  /** Where the event points: the address of this app. */
  url: string
  now?: Date
}

/** A repeating weekly calendar event. Times are "floating": they mean your local time wherever you are. */
export function buildIcs({ days, time, url, now = new Date() }: ReminderInput): string {
  const [h, m] = time.split(':').map(Number)
  const sorted = [...new Set(days)].sort()
  // The first event is the next chosen day at that time (today if it hasn't passed).
  const start = new Date(now)
  start.setHours(h, m, 0, 0)
  for (let i = 0; i < 8 && (!sorted.includes(start.getDay()) || start <= now); i++) start.setDate(start.getDate() + 1)
  const end = new Date(start.getTime() + 30 * 60_000)
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Self Authoring//Reminder//EN',
    'BEGIN:VEVENT',
    'UID:self-authoring-reminder@local',
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `RRULE:FREQ=WEEKLY;BYDAY=${sorted.map((d) => CODES[d]).join(',')}`,
    'SUMMARY:A good time for your writing',
    `DESCRIPTION:Whenever you are ready\\, pick up where you left off: ${url}`,
    `URL:${url}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:A good time for your writing',
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}
