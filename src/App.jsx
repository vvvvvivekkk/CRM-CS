import { useEffect, useState } from 'react'
import { StoreProvider, useStore } from './lib/store'
import { Toast } from './components/ui'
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
  { id: 'import', label: 'Import', icon: '⇅', el: Import },
]

const fromHash = () => {
  const h = window.location.hash.slice(1)
  return PAGES.some((p) => p.id === h) ? h : 'home'
}

function Shell() {
  const { toast } = useStore()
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
      </nav>
      <main className="main">
        <Current go={go} />
      </main>
      <Toast toast={toast} />
    </div>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  )
}
