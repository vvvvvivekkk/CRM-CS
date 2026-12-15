import { useCallback, useEffect, useState } from 'react'
import { StoreProvider, useStore, makeCohort } from './lib/store'
import { savedSession, forgetSession } from './lib/api'
import { Toast } from './components/ui'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Students from './pages/Students'
import Groups from './pages/Groups'
import Schedule from './pages/Schedule'
import Import from './pages/Import'

// The page shown comes from the URL hash (#students), so the browser back button works.
const PAGES = [
  { id: 'home', label: 'Home', icon: '✦', el: Dashboard },
  { id: 'students', label: 'Students', icon: '☺', el: Students },
  { id: 'groups', label: 'Squads', icon: '◎', el: Groups },
  { id: 'schedule', label: 'Schedule', icon: '▦', el: Schedule },
  { id: 'import', label: 'Setup', icon: '⚙', el: Import },
]

const fromHash = () => {
  const h = window.location.hash.slice(1)
  return PAGES.some((p) => p.id === h) ? h : 'home'
}

const SYNC_TEXT = {
  saved: 'Saved to Google Sheet',
  saving: 'Saving…',
  error: 'Not saved. Tap to retry',
  conflict: 'Reloading latest…',
  local: 'This device only',
}

function CohortSwitch() {
  const { full, cohort, setCohortId, dispatch, notify } = useStore()
  return (
    <label className="cohort-switch">
      <span className="sr-only">Cohort</span>
      <select
        value={cohort.id}
        onChange={(e) => {
          if (e.target.value === '__new') {
            const name = prompt('Name of the new cohort', `Cohort ${full.cohorts.length + 1}`)
            if (name?.trim()) {
              const c = makeCohort(name.trim())
              dispatch({ type: 'ADD_COHORT', cohort: c })
              setCohortId(c.id)
              notify(`Created ${c.name}`)
            }
            return
          }
          setCohortId(e.target.value)
        }}
      >
        {full.cohorts.map((c) => <option key={c.id} value={c.id}>{c.name}{c.status === 'done' ? ' (finished)' : ''}</option>)}
        <option value="__new">+ New cohort…</option>
      </select>
    </label>
  )
}

function Shell() {
  const { toast, sync, retrySave, cloud, onSignOut } = useStore()
  const [page, setPage] = useState(fromHash)

  useEffect(() => {
    const on = () => setPage(fromHash())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  const go = (id) => { window.location.hash = id; window.scrollTo(0, 0) }
  const Current = PAGES.find((p) => p.id === page).el

  return (
    <div className="app">
      <nav className="nav" aria-label="Main">
        <a className="brand" href="#home">
          <span className="brand-mark" aria-hidden="true">cs</span>
          <span className="brand-name">Class Squad</span>
        </a>
        <CohortSwitch />
        <ul>
          {PAGES.map((p) => (
            <li key={p.id}>
              <a href={`#${p.id}`} aria-current={page === p.id ? 'page' : undefined}>
                <span className="nav-icon" aria-hidden="true">{p.icon}</span>
                <span>{p.label}</span>
              </a>
            </li>
          ))}
        </ul>
        <div className="nav-foot">
          <button
            className={`sync sync-${sync}`}
            onClick={sync === 'error' ? retrySave : undefined}
            aria-live="polite"
          >
            <i aria-hidden="true" />{SYNC_TEXT[sync]}
          </button>
          <button className="link small" onClick={() => onSignOut()}>{cloud ? 'Sign out' : 'Sign in to Google Sheet'}</button>
        </div>
      </nav>
      <div className="mobile-top">
        <span className="brand-mark" aria-hidden="true">cs</span>
        <CohortSwitch />
        <span className={`sync-dot sync-${sync}`} title={SYNC_TEXT[sync]} onClick={sync === 'error' ? retrySave : undefined} />
      </div>
      <main className="main">
        <Current go={go} />
      </main>
      <Toast toast={toast} />
    </div>
  )
}

export default function App() {
  const [session, setSession] = useState(savedSession)
  const [message, setMessage] = useState('')

  const signOut = useCallback((why) => {
    forgetSession()
    setMessage(typeof why === 'string' ? why : '')
    setSession(null)
  }, [])

  if (!session) return <Login onLogin={(s) => { setMessage(''); setSession(s) }} message={message} />

  return (
    <StoreProvider key={session.mode + (session.url || '')} session={session} onSignOut={signOut}>
      <Shell />
    </StoreProvider>
  )
}
