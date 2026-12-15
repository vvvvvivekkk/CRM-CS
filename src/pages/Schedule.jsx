import { useState } from 'react'
import { useStore } from '../lib/store'
import { DAYS, newId } from '../lib/fields'
import { today, addDays, weekStart, pretty, prettyTime, fromISO } from '../lib/dates'
import { Avatar, Empty, Field, Modal } from '../components/ui'

export default function Schedule({ go }) {
  const { state, dispatch } = useStore()
  const [week, setWeek] = useState(weekStart(today()))
  const [openId, setOpenId] = useState(null)
  const [adding, setAdding] = useState(null) // date string

  const groupOf = (id) => state.groups.find((g) => g.id === id)
  const days = DAYS.map((d, i) => ({ name: d, date: addDays(week, i) }))
  const t = today()
  const end = addDays(week, 6)
  const label = `${fromISO(week).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} – ${fromISO(end).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`

  if (!state.groups.length) {
    return (
      <Empty title="No squads to schedule" action={<button className="btn btn-primary" onClick={() => go('groups')}>Make squads</button>}>
        Classes belong to a squad. Make squads first, then plan their classes.
      </Empty>
    )
  }

  return (
    <div>
      <header className="page-head">
        <h1>Schedule</h1>
        <div className="week-nav">
          <button className="icon-btn" onClick={() => setWeek(addDays(week, -7))} aria-label="Previous week">‹</button>
          <button className="btn btn-sm" onClick={() => setWeek(weekStart(t))}>This week</button>
          <button className="icon-btn" onClick={() => setWeek(addDays(week, 7))} aria-label="Next week">›</button>
        </div>
      </header>
      <p className="week-label">{label}</p>

      <div className="week">
        {days.map(({ name, date }) => {
          const list = state.sessions
            .filter((x) => x.date === date)
            .sort((a, b) => a.time.localeCompare(b.time))
          return (
            <section key={date} className={`day ${date === t ? 'is-today' : ''}`}>
              <header className="day-head">
                <b>{name}</b>
                <span>{fromISO(date).getDate()}</span>
              </header>
              <ul>
                {list.map((x) => {
                  const g = groupOf(x.groupId)
                  return (
                    <li key={x.id}>
                      <button className={`slot sq-${g?.color} st-${x.status}`} onClick={() => setOpenId(x.id)}>
                        <span className="slot-time">{prettyTime(x.time)}</span>
                        <b>{g?.name}</b>
                        <span className="slot-topic">{x.topic}</span>
                        {x.status !== 'planned' && <span className="slot-status">{x.status === 'done' ? 'Done' : 'Cancelled'}</span>}
                      </button>
                    </li>
                  )
                })}
              </ul>
              <button className="add-slot" onClick={() => setAdding(date)} aria-label={`Add class on ${pretty(date)}`}>+</button>
            </section>
          )
        })}
      </div>

      <SessionModal id={openId} onClose={() => setOpenId(null)} />

      <Modal open={!!adding} onClose={() => setAdding(null)} title={adding ? `New class on ${pretty(adding)}` : ''}>
        {adding && (
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault()
              const fd = new FormData(e.currentTarget)
              dispatch({ type: 'ADD_SESSIONS', sessions: [{ id: newId(), groupId: fd.get('group'), date: adding, time: fd.get('time'), topic: fd.get('topic'), status: 'planned', records: {} }] })
              setAdding(null)
            }}
          >
            <Field label="Squad">
              <select className="input" name="group" required>
                {state.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </Field>
            <div className="two-col">
              <Field label="Time"><input className="input" type="time" name="time" defaultValue="18:00" required /></Field>
              <Field label="Topic"><input className="input" name="topic" placeholder="e.g. How to read a paper" /></Field>
            </div>
            <footer className="modal-foot">
              <button type="button" className="btn" onClick={() => setAdding(null)}>Cancel</button>
              <button className="btn btn-primary">Add class</button>
            </footer>
          </form>
        )}
      </Modal>
    </div>
  )
}

// Opening a class: edit details and mark attendance + scores for each member.
export function SessionModal({ id, onClose }) {
  const { state, dispatch, notify } = useStore()
  const x = state.sessions.find((s) => s.id === id)
  const g = x && state.groups.find((gr) => gr.id === x.groupId)
  const members = x ? state.students.filter((s) => s.groupId === x.groupId) : []
  const update = (patch) => dispatch({ type: 'UPDATE_SESSION', id: x.id, patch })
  const setRecord = (sid, patch) =>
    update({ records: { ...x.records, [sid]: { present: false, score: '', note: '', ...x.records?.[sid], ...patch } } })

  return (
    <Modal open={!!x} onClose={onClose} title={g ? `${g.name}, ${pretty(x.date)}` : ''} wide>
      {x && (
        <div className="form">
          <div className="two-col">
            <Field label="Topic"><input className="input" value={x.topic} onChange={(e) => update({ topic: e.target.value })} /></Field>
            <div className="two-col tight">
              <Field label="Date"><input className="input" type="date" value={x.date} onChange={(e) => update({ date: e.target.value })} /></Field>
              <Field label="Time"><input className="input" type="time" value={x.time} onChange={(e) => update({ time: e.target.value })} /></Field>
            </div>
          </div>

          <div className="seg seg-wide" role="radiogroup" aria-label="Class status">
            {[['planned', 'Planned'], ['done', 'Done'], ['cancelled', 'Cancelled']].map(([v, l]) => (
              <button key={v} role="radio" aria-checked={x.status === v} className={x.status === v ? 'on' : ''} onClick={() => update({ status: v })}>{l}</button>
            ))}
          </div>

          <h3 className="h3">Attendance and progress</h3>
          {members.length ? (
            <>
              <div className="row">
                <button
                  className="btn btn-sm"
                  onClick={() => update({
                    status: 'done',
                    records: Object.fromEntries(members.map((s) => [s.id, { score: '', note: '', ...x.records?.[s.id], present: true }])),
                  })}
                >Mark everyone present</button>
              </div>
              <ul className="att-list">
                {members.map((s) => {
                  const r = x.records?.[s.id] || {}
                  return (
                    <li key={s.id}>
                      <button
                        className={`att-toggle ${r.present ? 'on' : ''}`}
                        aria-pressed={!!r.present}
                        onClick={() => setRecord(s.id, { present: !r.present })}
                      >
                        <Avatar name={s.name} size="sm" color={r.present ? g.color : 'lilac'} />
                        <span>{s.name}</span>
                        <span className="att-state">{r.present ? 'Present' : 'Absent'}</span>
                      </button>
                      <input className="input input-sm score" type="number" min="0" max="10" placeholder="Score /10" value={r.score ?? ''} onChange={(e) => setRecord(s.id, { score: e.target.value })} aria-label={`Score for ${s.name}`} />
                      <input className="input input-sm" placeholder="Note" value={r.note ?? ''} onChange={(e) => setRecord(s.id, { note: e.target.value })} aria-label={`Note for ${s.name}`} />
                    </li>
                  )
                })}
              </ul>
            </>
          ) : (
            <p className="muted">This squad has no members yet.</p>
          )}

          <Field label="Class notes">
            <textarea className="input" rows="2" value={x.notes || ''} onChange={(e) => update({ notes: e.target.value })} placeholder="What was covered, homework given" />
          </Field>

          <footer className="modal-foot">
            <button className="btn btn-danger" onClick={() => { if (confirm('Delete this class?')) { dispatch({ type: 'DELETE_SESSION', id: x.id }); notify('Class deleted'); onClose() } }}>Delete class</button>
            <button className="btn btn-primary" onClick={() => { notify('Saved'); onClose() }}>Save</button>
          </footer>
        </div>
      )}
    </Modal>
  )
}
