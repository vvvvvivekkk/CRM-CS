import { useMemo, useState } from 'react'
import { useStore, studentStats } from '../lib/store'
import { STAGES, DOMAINS, CLASS_DAYS, SLOTS, newId } from '../lib/fields'
import { pretty } from '../lib/dates'
import { Avatar, Dots, Empty, Field, Modal } from '../components/ui'

export default function Students({ go }) {
  const { state } = useStore()
  const [q, setQ] = useState('')
  const [domain, setDomain] = useState('')
  const [group, setGroup] = useState('')
  const [openId, setOpenId] = useState(null)
  const [adding, setAdding] = useState(false)

  const groupOf = (id) => state.groups.find((g) => g.id === id)
  const domains = [...new Set(state.students.map((s) => s.domain))]

  const list = useMemo(() => {
    const term = q.trim().toLowerCase()
    return state.students
      .filter((s) => !term || [s.name, s.email, s.phone, s.org].join(' ').toLowerCase().includes(term))
      .filter((s) => !domain || s.domain === domain)
      .filter((s) => !group || (group === 'none' ? !s.groupId : s.groupId === group))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [state.students, q, domain, group])

  if (!state.students.length) {
    return (
      <Empty
        title="Your class list is empty"
        action={
          <div className="row">
            <button className="btn btn-primary" onClick={() => go('import')}>Import students</button>
            <button className="btn" onClick={() => setAdding(true)}>Add one by hand</button>
          </div>
        }
      >
        Import the form responses, or add a student yourself.
        <AddStudent open={adding} onClose={() => setAdding(false)} />
      </Empty>
    )
  }

  return (
    <div>
      <header className="page-head">
        <h1>Students <span className="count">{state.students.length}</span></h1>
        <button className="btn btn-primary" onClick={() => setAdding(true)}>Add student</button>
      </header>

      <div className="filters">
        <input className="input search" placeholder="Search name, email, phone, college" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search students" />
        <select className="input" value={domain} onChange={(e) => setDomain(e.target.value)} aria-label="Filter by domain">
          <option value="">All domains</option>
          {domains.map((d) => <option key={d}>{d}</option>)}
        </select>
        <select className="input" value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Filter by squad">
          <option value="">All squads</option>
          <option value="none">No squad</option>
          {state.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      </div>

      {list.length ? (
        <ul className="student-list">
          {list.map((s) => {
            const g = groupOf(s.groupId)
            const st = studentStats(state, s.id)
            return (
              <li key={s.id}>
                <button className="student-row" onClick={() => setOpenId(s.id)}>
                  <Avatar name={s.name} color={g?.color} />
                  <span className="sr-main">
                    <b>{s.name}</b>
                    <span className="muted">{s.org || s.status} · {s.domain}</span>
                  </span>
                  <span className="sr-levels">
                    <span><small>Research</small><Dots value={s.research} label="Research" /></span>
                    <span><small>Coding</small><Dots value={s.coding} label="Coding" /></span>
                  </span>
                  <span className="sr-stage">{STAGES[s.stage]}</span>
                  <span className="sr-att">{st.attendance == null ? '–' : `${st.attendance}%`}</span>
                  <span className={`tag ${g ? `bg-${g.color}` : 'tag-empty'}`}>{g ? g.name : 'No squad'}</span>
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="muted pad">No one matches these filters.</p>
      )}

      <StudentDrawer id={openId} onClose={() => setOpenId(null)} />
      <AddStudent open={adding} onClose={() => setAdding(false)} />
    </div>
  )
}

export function StudentDrawer({ id, onClose }) {
  const { state, full, dispatch, notify, cohort } = useStore()
  const s = state.students.find((x) => x.id === id)
  const st = s ? studentStats(state, s.id) : null
  const g = s && state.groups.find((x) => x.id === s.groupId)
  const history = s
    ? state.sessions
        .filter((x) => x.status === 'done' && x.records?.[s.id])
        .sort((a, b) => b.date.localeCompare(a.date))
    : []
  const friendIn = s?.friend && state.students.find((x) => x.name.toLowerCase() === s.friend.toLowerCase())

  const update = (patch) => dispatch({ type: 'UPDATE_STUDENT', id: s.id, patch })

  return (
    <Modal open={!!s} onClose={onClose} title={s?.name || ''} wide>
      {s && (
        <div className="drawer">
          <div className="drawer-top">
            <Avatar name={s.name} color={g?.color} size="lg" />
            <div>
              <p><b>{s.status}</b>{s.org && ` at ${s.org}`}{s.role && `, ${s.role}`}</p>
              <p className="muted">
                {s.phone && <a href={`https://wa.me/${s.phone.replace(/^\+/, '').replace(/^(\d{10})$/, '91$1')}`} target="_blank" rel="noreferrer">WhatsApp {s.phone}</a>}
                {s.email && <> · <a href={`mailto:${s.email}`}>{s.email}</a></>}
              </p>
            </div>
          </div>

          <div className="mini-stats">
            <div><b>{st.attendance == null ? '–' : `${st.attendance}%`}</b><span>attendance</span></div>
            <div><b>{st.present}/{st.total}</b><span>classes attended</span></div>
            <div><b>{st.avgScore ?? '–'}</b><span>avg score /10</span></div>
          </div>

          <h3 className="h3">Research journey</h3>
          <ol className="stepper">
            {STAGES.map((label, i) => (
              <li key={label}>
                <button
                  className={i <= s.stage ? 'done' : ''}
                  aria-current={i === s.stage ? 'step' : undefined}
                  onClick={() => update({ stage: i })}
                >
                  <span className="step-n">{i + 1}</span>{label}
                </button>
              </li>
            ))}
          </ol>

          <div className="two-col">
            <Field label="Squad">
              <select className="input" value={s.groupId || ''} onChange={(e) => dispatch({ type: 'ASSIGN', id: s.id, groupId: e.target.value || null })}>
                <option value="">No squad</option>
                {state.groups.map((x) => <option key={x.id} value={x.id}>{x.name} · {x.domain || 'Mixed'}</option>)}
              </select>
            </Field>
            <Field label="Cohort">
              <select
                className="input"
                value={cohort.id}
                onChange={(e) => {
                  const to = full.cohorts.find((c) => c.id === e.target.value)
                  dispatch({ type: 'MOVE_STUDENT', id: s.id, to: to.id })
                  notify(`Moved ${s.name} to ${to.name}`)
                  onClose()
                }}
              >
                {full.cohorts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Domain">
              <select className="input" value={s.domain} onChange={(e) => update({ domain: e.target.value })}>
                {[...new Set([...DOMAINS, s.domain])].map((d) => <option key={d}>{d}</option>)}
              </select>
            </Field>
            <Field label={`Research experience: ${s.research}/5`}>
              <input type="range" min="0" max="5" value={s.research} onChange={(e) => update({ research: +e.target.value })} />
            </Field>
            <Field label={`Programming skill: ${s.coding}/5`}>
              <input type="range" min="0" max="5" value={s.coding} onChange={(e) => update({ coding: +e.target.value })} />
            </Field>
          </div>

          <dl className="facts">
            <div><dt>Free on</dt><dd>{s.days.join(', ') || '–'} · {s.slots.join(', ') || '–'}</dd></div>
            <div><dt>Goal</dt><dd>{s.goal || '–'}</dd></div>
            <div><dt>Topic idea</dt><dd>{s.topic || '–'}</dd></div>
            <div><dt>Hours per week</dt><dd>{s.hours || '–'}</dd></div>
            {s.friend && (
              <div><dt>Wants to be with</dt><dd>
                {s.friend}{' '}
                {friendIn && (friendIn.groupId && friendIn.groupId === s.groupId
                  ? <span className="tag bg-mint">same squad</span>
                  : <span className="tag tag-warn">different squad</span>)}
              </dd></div>
            )}
          </dl>

          <Field label="Your notes">
            <textarea className="input" rows="3" value={s.notes} onChange={(e) => update({ notes: e.target.value })} placeholder="Strengths, follow-ups, anything to remember" />
          </Field>

          {history.length > 0 && (
            <>
              <h3 className="h3">Class history</h3>
              <ul className="history">
                {history.map((x) => {
                  const r = x.records[s.id]
                  return (
                    <li key={x.id}>
                      <span className={`pill ${r.present ? 'bg-mint' : 'bg-pink'}`}>{r.present ? 'Present' : 'Absent'}</span>
                      <span>{pretty(x.date)}</span>
                      <span className="muted">{x.topic}</span>
                      {r.score !== '' && r.score != null && <b>{r.score}/10</b>}
                    </li>
                  )
                })}
              </ul>
            </>
          )}

          <footer className="modal-foot">
            <button
              className="btn btn-danger"
              onClick={() => {
                if (confirm(`Remove ${s.name}? Their attendance is kept in old classes but they leave the list.`)) {
                  dispatch({ type: 'DELETE_STUDENT', id: s.id }); notify(`Removed ${s.name}`); onClose()
                }
              }}
            >Remove student</button>
            <button className="btn btn-primary" onClick={onClose}>Done</button>
          </footer>
        </div>
      )}
    </Modal>
  )
}

function AddStudent({ open, onClose }) {
  const { dispatch, notify } = useStore()
  const blank = { name: '', phone: '', email: '', status: 'Student', org: '', domain: DOMAINS[0], research: 0, coding: 0, days: [], slots: [] }
  const [f, setF] = useState(blank)
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))
  const toggle = (k, v) => set(k, f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v])

  const save = (e) => {
    e.preventDefault()
    dispatch({
      type: 'UPSERT_STUDENTS',
      students: [{ ...f, id: newId(), name: f.name.trim(), email: f.email.trim().toLowerCase(), stage: 0, groupId: null, notes: '', createdAt: Date.now(), goal: '', topic: '', hours: '', mode: '', friend: '', role: '', city: '', exp: '', linkedin: '', published: '', heard: '' }],
    })
    notify(`Added ${f.name}`)
    setF(blank)
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title="Add student">
      <form onSubmit={save} className="form">
        <Field label="Full name"><input className="input" required value={f.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <div className="two-col">
          <Field label="Phone"><input className="input" value={f.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
          <Field label="Email"><input className="input" type="email" value={f.email} onChange={(e) => set('email', e.target.value)} /></Field>
          <Field label="Student or working">
            <select className="input" value={f.status} onChange={(e) => set('status', e.target.value)}>
              <option>Student</option><option>Working professional</option>
            </select>
          </Field>
          <Field label="College / company"><input className="input" value={f.org} onChange={(e) => set('org', e.target.value)} /></Field>
          <Field label="Domain">
            <select className="input" value={f.domain} onChange={(e) => set('domain', e.target.value)}>
              {DOMAINS.map((d) => <option key={d}>{d}</option>)}
            </select>
          </Field>
          <Field label={`Research experience: ${f.research}/5`}>
            <input type="range" min="0" max="5" value={f.research} onChange={(e) => set('research', +e.target.value)} />
          </Field>
        </div>
        <fieldset className="chips-field">
          <legend>Free days</legend>
          {CLASS_DAYS.map((d) => <button type="button" key={d} className={`chip ${f.days.includes(d) ? 'on' : ''}`} aria-pressed={f.days.includes(d)} onClick={() => toggle('days', d)}>{d}</button>)}
        </fieldset>
        <fieldset className="chips-field">
          <legend>Free time</legend>
          {SLOTS.map((d) => <button type="button" key={d} className={`chip ${f.slots.includes(d) ? 'on' : ''}`} aria-pressed={f.slots.includes(d)} onClick={() => toggle('slots', d)}>{d}</button>)}
        </fieldset>
        <footer className="modal-foot">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary">Add student</button>
        </footer>
      </form>
    </Modal>
  )
}
