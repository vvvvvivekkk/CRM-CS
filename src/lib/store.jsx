// store.jsx — the app's "memory".
// All data lives in one object (state). Changes go through `dispatch({ type, ... })`.
// Every change is saved to the browser's localStorage, so a page refresh keeps everything.
import { createContext, useContext, useEffect, useReducer, useState, useCallback } from 'react'
import { newId } from './fields'

const KEY = 'crm-cs:v1'
export const GROUP_COLORS = ['pink', 'mint', 'butter', 'cobalt', 'peach', 'lilac']

const empty = { students: [], groups: [], sessions: [], settings: { sheetUrl: '' } }

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...empty, ...JSON.parse(raw) } : empty
  } catch {
    return empty
  }
}

// Same person = same email or same phone number.
const samePerson = (a, b) => (a.email && a.email === b.email) || (a.phone && a.phone === b.phone)

function reducer(state, a) {
  switch (a.type) {
    case 'UPSERT_STUDENTS': {
      const students = [...state.students]
      let added = 0, updated = 0
      for (const inc of a.students) {
        const i = students.findIndex((s) => samePerson(s, inc))
        if (i === -1) { students.push(inc); added++ }
        else {
          // keep teacher-owned fields (group, stage, notes) and refresh form answers
          const { id, groupId, stage, createdAt, notes, ...form } = inc
          students[i] = { ...students[i], ...form, notes: students[i].notes || notes }
          updated++
        }
      }
      a.report?.({ added, updated })
      return { ...state, students }
    }
    case 'UPDATE_STUDENT':
      return { ...state, students: state.students.map((s) => (s.id === a.id ? { ...s, ...a.patch } : s)) }
    case 'DELETE_STUDENT':
      return { ...state, students: state.students.filter((s) => s.id !== a.id) }
    case 'ASSIGN':
      return { ...state, students: state.students.map((s) => (s.id === a.id ? { ...s, groupId: a.groupId } : s)) }

    case 'APPLY_AUTO_GROUPS': {
      // a.result comes from autoGroup(); a.replace = also remove current groups first
      const base = a.replace ? [] : state.groups
      const used = base.length
      const newGroups = a.result.groups.map((g, i) => ({
        id: newId(),
        name: `Squad ${used + i + 1}`,
        color: GROUP_COLORS[(used + i) % GROUP_COLORS.length],
        domain: g.domain,
        day: g.day,
        slot: g.slot,
        memberIds: g.memberIds,
      }))
      const owner = {}
      for (const g of newGroups) for (const id of g.memberIds) owner[id] = g.id
      const keepIds = new Set(base.map((g) => g.id))
      const students = state.students.map((s) => {
        if (owner[s.id]) return { ...s, groupId: owner[s.id] }
        if (a.replace || !keepIds.has(s.groupId)) return { ...s, groupId: null }
        return s
      })
      const groups = [...base, ...newGroups.map(({ memberIds, ...g }) => g)]
      const groupIds = new Set(groups.map((g) => g.id))
      return { ...state, groups, students, sessions: state.sessions.filter((x) => groupIds.has(x.groupId)) }
    }
    case 'ADD_GROUP': {
      const n = state.groups.length
      const g = { id: newId(), name: `Squad ${n + 1}`, color: GROUP_COLORS[n % GROUP_COLORS.length], domain: '', day: null, slot: null, ...a.group }
      return { ...state, groups: [...state.groups, g] }
    }
    case 'UPDATE_GROUP':
      return { ...state, groups: state.groups.map((g) => (g.id === a.id ? { ...g, ...a.patch } : g)) }
    case 'DELETE_GROUP':
      return {
        ...state,
        groups: state.groups.filter((g) => g.id !== a.id),
        students: state.students.map((s) => (s.groupId === a.id ? { ...s, groupId: null } : s)),
        sessions: state.sessions.filter((x) => x.groupId !== a.id),
      }

    case 'ADD_SESSIONS':
      return { ...state, sessions: [...state.sessions, ...a.sessions] }
    case 'UPDATE_SESSION':
      return { ...state, sessions: state.sessions.map((x) => (x.id === a.id ? { ...x, ...a.patch } : x)) }
    case 'DELETE_SESSION':
      return { ...state, sessions: state.sessions.filter((x) => x.id !== a.id) }

    case 'SETTINGS':
      return { ...state, settings: { ...state.settings, ...a.patch } }
    case 'RESTORE':
      return { ...empty, ...a.data }
    case 'RESET':
      return empty
    default:
      return state
  }
}

const Ctx = createContext(null)

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, load)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* storage full or blocked */ }
  }, [state])

  const notify = useCallback((text) => {
    setToast({ text, at: Date.now() })
  }, [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2800)
    return () => clearTimeout(t)
  }, [toast])

  return <Ctx.Provider value={{ state, dispatch, notify, toast }}>{children}</Ctx.Provider>
}

export const useStore = () => useContext(Ctx)

// ---- derived numbers used across pages ----
export function studentStats(state, studentId) {
  let total = 0, present = 0, scores = []
  for (const x of state.sessions) {
    if (x.status !== 'done') continue
    const r = x.records?.[studentId]
    if (!r) continue
    total++
    if (r.present) present++
    if (r.score != null && r.score !== '') scores.push(Number(r.score))
  }
  return {
    total,
    present,
    attendance: total ? Math.round((present / total) * 100) : null,
    avgScore: scores.length ? +(scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : null,
  }
}
