// Small date helpers. Dates are stored as "YYYY-MM-DD" text so they never shift by time zone.
import { DAYS } from './fields'

export const toISO = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const fromISO = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const today = () => toISO(new Date())

export const addDays = (iso, n) => {
  const d = fromISO(iso)
  d.setDate(d.getDate() + n)
  return toISO(d)
}

// Monday of the week that contains `iso`
export const weekStart = (iso) => {
  const d = fromISO(iso)
  const shift = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - shift)
  return toISO(d)
}

export const dayName = (iso) => DAYS[(fromISO(iso).getDay() + 6) % 7]

// First date on/after `iso` that falls on `day` ("Sat")
export const nextDay = (iso, day) => {
  let d = iso
  for (let i = 0; i < 7; i++) {
    if (dayName(d) === day) return d
    d = addDays(d, 1)
  }
  return iso
}

export const pretty = (iso) =>
  fromISO(iso).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })

export const prettyTime = (t) => {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  const ampm = h >= 12 ? 'pm' : 'am'
  return `${((h + 11) % 12) + 1}${m ? ':' + String(m).padStart(2, '0') : ''}${ampm}`
}
