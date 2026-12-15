// fields.js — turns one spreadsheet row (from Google Forms / Excel) into a "student" object.
// Each form question title is matched by keywords, so the sheet does not need exact titles.

// Order matters: more specific keys come first ("college / company NAME" must not become "name").
const COLUMNS = [
  ['timestamp', ['timestamp']],
  ['org', ['college', 'company']],
  ['role', ['degree', 'job role']],
  ['exp', ['years of work']],
  ['linkedin', ['linkedin']],
  ['phone', ['phone', 'mobile', 'whatsapp', 'number']],
  ['email', ['email', 'mail']],
  ['city', ['city', 'country', 'location']],
  ['status', ['you are', 'profession', 'occupation', 'student / working']],
  ['domain', ['domain', 'interest']],
  ['research', ['research']],
  ['coding', ['programming', 'coding']],
  ['published', ['published', 'submitted a paper']],
  ['goal', ['goal']],
  ['topic', ['topic', 'idea']],
  ['days', ['days']],
  ['slots', ['time slot', 'slots', 'timing']],
  ['hours', ['hours']],
  ['mode', ['mode']],
  ['friend', ['friend']],
  ['heard', ['hear']],
  ['notes', ['anything else']],
  ['name', ['full name', 'name']],
]

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
// Classes run on weekends only, so these are the days offered when picking a squad's day.
export const CLASS_DAYS = ['Sat', 'Sun']
export const SLOTS = ['Morning', 'Afternoon', 'Evening', 'Night']
export const SLOT_TIME = { Morning: '08:00', Afternoon: '13:00', Evening: '18:00', Night: '20:30' }

// A sequence, so it is shown as numbered steps in the app.
export const STAGES = ['Joined', 'Topic picked', 'Reading papers', 'Experiments', 'Writing', 'Submitted', 'Published']

export const DOMAINS = [
  'Machine Learning', 'Deep Learning', 'NLP / LLMs', 'Computer Vision',
  'Generative AI / Agents', 'Data Science & Analytics', 'Robotics / IoT', 'Other',
]

export function newId() {
  return (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2)) .slice(0, 8)
}

// Work out which header belongs to which field.
export function mapHeaders(headers) {
  const map = {}
  const used = new Set()
  for (const h of headers) {
    const low = String(h).toLowerCase()
    for (const [key, words] of COLUMNS) {
      if (used.has(key)) continue
      if (words.some((w) => low.includes(w))) {
        map[h] = key
        used.add(key)
        break
      }
    }
  }
  return map
}

const list = (v) => String(v ?? '').split(',').map((s) => s.trim()).filter(Boolean)
const num = (v) => {
  const n = parseInt(String(v ?? '').match(/\d+/)?.[0] ?? '', 10)
  return Number.isNaN(n) ? 0 : Math.max(0, Math.min(5, n))
}

// "Monday" -> "Mon", "Evening (5-8 PM)" -> "Evening"
const normDay = (d) => DAYS.find((x) => d.toLowerCase().startsWith(x.toLowerCase())) || null
const normSlot = (s) => SLOTS.find((x) => s.toLowerCase().startsWith(x.toLowerCase())) || null

export function rowToStudent(row, headerMap) {
  const r = {}
  for (const [h, key] of Object.entries(headerMap)) r[key] = row[h]
  if (!String(r.name ?? '').trim()) return null
  return {
    id: newId(),
    name: String(r.name).trim(),
    phone: String(r.phone ?? '').replace(/[^+0-9]/g, ''),
    email: String(r.email ?? '').trim().toLowerCase(),
    city: String(r.city ?? '').trim(),
    status: /work|prof/i.test(r.status ?? '') ? 'Working professional' : 'Student',
    org: String(r.org ?? '').trim(),
    role: String(r.role ?? '').trim(),
    exp: String(r.exp ?? '').trim(),
    linkedin: String(r.linkedin ?? '').trim(),
    domain: String(r.domain ?? '').trim() || 'Other',
    research: num(r.research),
    coding: num(r.coding),
    published: String(r.published ?? '').trim(),
    goal: String(r.goal ?? '').trim(),
    topic: String(r.topic ?? '').trim(),
    days: list(r.days).map(normDay).filter(Boolean),
    slots: list(r.slots).map(normSlot).filter(Boolean),
    hours: String(r.hours ?? '').trim(),
    mode: String(r.mode ?? '').trim(),
    friend: String(r.friend ?? '').trim(),
    heard: String(r.heard ?? '').trim(),
    notes: String(r.notes ?? '').trim(),
    stage: 0,
    groupId: null,
    createdAt: Date.now(),
  }
}

export const initials = (name) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('')
