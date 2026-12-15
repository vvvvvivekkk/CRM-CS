// store.jsx — the app's "memory".
//
// All data lives in one object (state):
//   { cohorts, students, groups, sessions, settings }
// Students, squads (groups) and classes (sessions) each carry a cohortId.
// Pages only see the selected cohort (see `view` below), so they don't need to filter themselves.
//
// Saving:
//   - "cloud" mode: every change is sent to the Google Sheet (via the Apps Script) ~1 second later.
//   - "local" mode: saved in this browser only (for trying the app).
import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState, useCallback } from 'react'
import { newId } from './fields'
import { call } from './api'

const LOCAL_KEY = 'crm-cs:v1'
const COHORT_KEY = 'crm-cs:cohort'
export const GROUP_COLORS = ['pink', 'mint', 'butter', 'cobalt', 'peach', 'lilac']

const empty = { cohorts: [], students: [], groups: [], sessions: [], settings: {} }

export const makeCohort = (name) => ({ id: newId(), name, status: 'active', startDate: '', createdAt: Date.now() })

// Makes older or partial data safe to use: every record gets a cohort.
export function normalize(raw) {
  const d = { ...empty, ...(raw || {}) }
  d.cohorts = [...(d.cohorts || [])]
  const needsDefault = [...d.students, ...d.groups, ...d.sessions].some((x) => !x.cohortId)
  if (!d.cohorts.length || needsDefault) {
    if (!d.cohorts.length) d.cohorts.push(makeCohort('Cohort 1'))
    const first = d.cohorts[0].id
    const fix = (x) => (x.cohortId ? x : { ...x, cohortId: first })
    d.students = d.students.map(fix)
    d.groups = d.groups.map(fix)
    d.sessions = d.sessions.map(fix)
  }
  return d
}

function loadLocal() {
  try {
    const raw = localStorage.getItem(LOCAL_KEY)
    return normalize(raw ? JSON.parse(raw) : null)
  } catch {
    return normalize(null)
  }
}

// Same person = same email or same phone number, inside the same cohort.
const samePerson = (a, b) =>
  a.cohortId === b.cohortId && ((a.email && a.email === b.email) || (a.phone && a.phone === b.phone))

function reducer(state, a) {
  const cid = a.cohortId
  switch (a.type) {
    // ---- cohorts ----
    case 'ADD_COHORT':
      return { ...state, cohorts: [...state.cohorts, a.cohort] }
    case 'UPDATE_COHORT':
      return { ...state, cohorts: state.cohorts.map((c) => (c.id === a.id ? { ...c, ...a.patch } : c)) }
    case 'DELETE_COHORT':
      return {
        ...state,
        cohorts: state.cohorts.filter((c) => c.id !== a.id),
        students: state.students.filter((s) => s.cohortId !== a.id),
        groups: state.groups.filter((g) => g.cohortId !== a.id),
        sessions: state.sessions.filter((x) => x.cohortId !== a.id),
      }

    // ---- students ----
    case 'UPSERT_STUDENTS': {
      const students = [...state.students]
      let added = 0, updated = 0
      for (const raw of a.students) {
        const inc = { ...raw, cohortId: cid }
        const i = students.findIndex((s) => samePerson(s, inc))
        if (i === -1) { students.push(inc); added++ }
        else {
          // keep the teacher's fields (squad, stage, notes); refresh the form answers
          const { id, groupId, stage, createdAt, notes, cohortId, ...form } = inc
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
    case 'MOVE_STUDENT':
      return { ...state, students: state.students.map((s) => (s.id === a.id ? { ...s, cohortId: a.to, groupId: null } : s)) }

    // ---- squads ----
    case 'APPLY_AUTO_GROUPS': {
      const mine = state.groups.filter((g) => g.cohortId === cid)
      const others = state.groups.filter((g) => g.cohortId !== cid)
      const base = a.replace ? [] : mine
      const newGroups = a.result.groups.map((g, i) => ({
        id: newId(),
        cohortId: cid,
        name: `Squad ${base.length + i + 1}`,
        color: GROUP_COLORS[(base.length + i) % GROUP_COLORS.length],
        domain: g.domain,
        day: g.day,
        slot: g.slot,
        memberIds: g.memberIds,
      }))
      const owner = {}
      for (const g of newGroups) for (const id of g.memberIds) owner[id] = g.id
      const kept = new Set(base.map((g) => g.id))
      const students = state.students.map((s) => {
        if (s.cohortId !== cid) return s
        if (owner[s.id]) return { ...s, groupId: owner[s.id] }
        return kept.has(s.groupId) ? s : { ...s, groupId: null }
      })
      const groups = [...others, ...base, ...newGroups.map(({ memberIds, ...g }) => g)]
      const alive = new Set(groups.map((g) => g.id))
      return { ...state, groups, students, sessions: state.sessions.filter((x) => alive.has(x.groupId)) }
    }
    case 'ADD_GROUP': {
      const n = state.groups.filter((g) => g.cohortId === cid).length
      const g = { id: newId(), cohortId: cid, name: `Squad ${n + 1}`, color: GROUP_COLORS[n % GROUP_COLORS.length], domain: '', day: null, slot: null }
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

    // ---- classes ----
    case 'ADD_SESSIONS':
      return { ...state, sessions: [...state.sessions, ...a.sessions.map((x) => ({ ...x, cohortId: cid }))] }
    case 'UPDATE_SESSION':
      return { ...state, sessions: state.sessions.map((x) => (x.id === a.id ? { ...x, ...a.patch } : x)) }
    case 'DELETE_SESSION':
      return { ...state, sessions: state.sessions.filter((x) => x.id !== a.id) }

    case 'RESTORE':
      return normalize(a.data)
    case 'RESET':
      return normalize(null)
    default:
      return state
  }
}

const Ctx = createContext(null)

export function StoreProvider({ session, onSignOut, children }) {
  const cloud = session.mode === 'cloud'
  const [full, rawDispatch] = useReducer(reducer, undefined, () => (cloud ? normalize(null) : loadLocal()))
  const [ready, setReady] = useState(!cloud)
  const [loadError, setLoadError] = useState('')
  const [sync, setSync] = useState(cloud ? 'saved' : 'local') // saved | saving | error | conflict | local
  const [toast, setToast] = useState(null)
  const [cohortId, setCohortIdRaw] = useState(() => {
    try { return localStorage.getItem(COHORT_KEY) } catch { return null }
  })

  const version = useRef(null)
  const dirty = useRef(false) // true only after a change made in this browser

  const notify = useCallback((text) => setToast({ text, at: Date.now() }), [])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2800)
    return () => clearTimeout(t)
  }, [toast])

  // Every page action goes through here; it stamps the current cohort and marks data as changed.
  const current = full.cohorts.find((c) => c.id === cohortId) || full.cohorts.find((c) => c.status !== 'done') || full.cohorts[0]
  const dispatch = useCallback((action) => {
    dirty.current = true
    rawDispatch({ cohortId: current?.id, ...action })
  }, [current?.id])

  const setCohortId = (id) => {
    setCohortIdRaw(id)
    try { localStorage.setItem(COHORT_KEY, id) } catch { /* ignore */ }
  }

  // ---- load from the sheet ----
  const reload = useCallback(async () => {
    if (!cloud) return
    setLoadError('')
    try {
      const res = await call(session, 'load')
      version.current = res.version
      dirty.current = false
      rawDispatch({ type: 'RESTORE', data: res.data })
      setSync('saved')
      setReady(true)
    } catch (e) {
      if (/password/i.test(e.message)) { onSignOut(e.message); return }
      setLoadError(e.message)
    }
  }, [cloud, session, onSignOut])

  useEffect(() => { reload() }, [reload])

  // ---- save ----
  const saveTimer = useRef(null)
  const saveNow = useCallback(async (data) => {
    setSync('saving')
    try {
      const res = await call(session, 'save', { data, version: version.current })
      version.current = res.version
      setSync('saved')
    } catch (e) {
      if (e.conflict) {
        setSync('conflict')
        notify('Changed on another device. Loading the latest data.')
        reload()
      } else {
        setSync('error')
      }
    }
  }, [session, notify, reload])

  useEffect(() => {
    if (!cloud) {
      try { localStorage.setItem(LOCAL_KEY, JSON.stringify(full)) } catch { /* storage full */ }
      return
    }
    if (!ready || !dirty.current) return
    setSync('saving')
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => saveNow(full), 1000)
    return () => clearTimeout(saveTimer.current)
  }, [full, cloud, ready, saveNow])

  // warn before closing the tab while a save is still pending
  useEffect(() => {
    const warn = (e) => { if (sync === 'saving' || sync === 'error') { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [sync])

  // What pages see: only the selected cohort.
  const view = useMemo(() => {
    const id = current?.id
    return {
      ...full,
      students: full.students.filter((s) => s.cohortId === id),
      groups: full.groups.filter((g) => g.cohortId === id),
      sessions: full.sessions.filter((x) => x.cohortId === id),
    }
  }, [full, current?.id])

  const value = {
    state: view, full, dispatch, notify, toast,
    cohort: current, setCohortId,
    session, cloud, sync, retrySave: () => saveNow(full), reload, onSignOut,
  }

  if (!ready) {
    return (
      <div className="boot">
        <div className="brand-mark big" aria-hidden="true">cs</div>
        {loadError ? (
          <>
            <p className="error" role="alert">{loadError}</p>
            <div className="row">
              <button className="btn btn-primary" onClick={reload}>Try again</button>
              <button className="btn" onClick={() => onSignOut()}>Sign out</button>
            </div>
          </>
        ) : (
          <p className="muted">Opening your sheet…</p>
        )}
      </div>
    )
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export const useStore = () => useContext(Ctx)

// ---- numbers used across pages ----
export function studentStats(state, studentId) {
  let total = 0, present = 0
  const scores = []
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
