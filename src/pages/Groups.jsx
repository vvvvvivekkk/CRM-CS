import { useState } from 'react'
import { useStore, GROUP_COLORS } from '../lib/store'
import { autoGroup } from '../lib/grouping'
import { CLASS_DAYS, SLOTS, SLOT_TIME, newId } from '../lib/fields'
import { today, nextDay, addDays } from '../lib/dates'
import { Avatar, Dots, Empty, Field, Modal } from '../components/ui'
import { StudentDrawer } from './Students'

export default function Groups({ go }) {
  const { state, dispatch, notify } = useStore()
  const [opts, setOpts] = useState({ byDomain: true, byTime: true, level: 'similar', prefer: 4 })
  const [preview, setPreview] = useState(null)
  const [planFor, setPlanFor] = useState(null)
  const [openStudent, setOpenStudent] = useState(null)

  const unassigned = state.students.filter((s) => !s.groupId)
  const members = (gid) => state.students.filter((s) => s.groupId === gid)

  const runAuto = (replace) => {
    const pool = replace ? state.students : unassigned
    const result = autoGroup(pool, opts)
    setPreview({ result, replace, pool: pool.length })
  }

  if (!state.students.length) {
    return (
      <Empty title="No students to group" action={<button className="btn btn-primary" onClick={() => go('import')}>Import students</button>}>
        Squads are made from your student list. Import it first.
      </Empty>
    )
  }

  return (
    <div>
      <header className="page-head">
        <h1>Squads <span className="count">{state.groups.length}</span></h1>
        <button className="btn" onClick={() => dispatch({ type: 'ADD_GROUP', group: {} })}>New empty squad</button>
      </header>

      <section className="auto-box">
        <div className="auto-copy">
          <h2>Make squads automatically</h2>
          <p>Groups of {opts.prefer === 4 ? '4, then 3' : '3, then 4'} who share a free day and time{opts.byDomain ? ' and the same domain' : ''}.</p>
        </div>
        <div className="auto-opts">
          <label className="switch"><input type="checkbox" checked={opts.byDomain} onChange={(e) => setOpts({ ...opts, byDomain: e.target.checked })} /><span>Same domain</span></label>
          <label className="switch"><input type="checkbox" checked={opts.byTime} onChange={(e) => setOpts({ ...opts, byTime: e.target.checked })} /><span>Shared free time</span></label>
          <div className="seg" role="radiogroup" aria-label="Level mix">
            {[['similar', 'Similar level'], ['mixed', 'Mixed level']].map(([v, l]) => (
              <button key={v} role="radio" aria-checked={opts.level === v} className={opts.level === v ? 'on' : ''} onClick={() => setOpts({ ...opts, level: v })}>{l}</button>
            ))}
          </div>
          <div className="seg" role="radiogroup" aria-label="Preferred size">
            {[4, 3].map((v) => (
              <button key={v} role="radio" aria-checked={opts.prefer === v} className={opts.prefer === v ? 'on' : ''} onClick={() => setOpts({ ...opts, prefer: v })}>Prefer {v}</button>
            ))}
          </div>
        </div>
        <div className="row">
          <button className="btn btn-primary" disabled={!unassigned.length} onClick={() => runAuto(false)}>
            Group the {unassigned.length} unassigned
          </button>
          {state.groups.length > 0 && <button className="btn" onClick={() => runAuto(true)}>Redo all squads</button>}
        </div>
      </section>

      {unassigned.length > 0 && (
        <section className="tray">
          <h2>Waiting for a squad <span className="count">{unassigned.length}</span></h2>
          <ul className="chip-list">
            {unassigned.map((s) => (
              <li key={s.id}>
                <button className="person-chip" onClick={() => setOpenStudent(s.id)}>
                  <Avatar name={s.name} size="xs" />{s.name}
                  <small>{s.domain} · {s.days.join('/') || 'no days'} {s.slots.join('/')}</small>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {state.groups.length ? (
        <div className="squads">
          {state.groups.map((g) => {
            const m = members(g.id)
            const sessions = state.sessions.filter((x) => x.groupId === g.id)
            const size = m.length
            return (
              <article key={g.id} className={`squad sq-${g.color}`}>
                <header className="squad-head">
                  <input
                    className="squad-name"
                    value={g.name}
                    onChange={(e) => dispatch({ type: 'UPDATE_GROUP', id: g.id, patch: { name: e.target.value } })}
                    aria-label="Squad name"
                  />
                  <span className={`size ${size < 3 || size > 4 ? 'size-warn' : ''}`} title="Members">{size}/4</span>
                </header>
                <p className="squad-meta">{g.domain || 'Mixed domains'}</p>
                <div className="squad-when">
                  <select className="input input-sm" value={g.day || ''} onChange={(e) => dispatch({ type: 'UPDATE_GROUP', id: g.id, patch: { day: e.target.value || null } })} aria-label="Class day">
                    <option value="">Day?</option>
                    {CLASS_DAYS.map((d) => <option key={d}>{d}</option>)}
                  </select>
                  <select className="input input-sm" value={g.slot || ''} onChange={(e) => dispatch({ type: 'UPDATE_GROUP', id: g.id, patch: { slot: e.target.value || null } })} aria-label="Class time">
                    <option value="">Time?</option>
                    {SLOTS.map((d) => <option key={d}>{d}</option>)}
                  </select>
                </div>

                <ul className="members">
                  {m.map((s) => (
                    <li key={s.id}>
                      <button className="member" onClick={() => setOpenStudent(s.id)}>
                        <Avatar name={s.name} size="sm" color={g.color === 'lilac' ? 'butter' : 'lilac'} />
                        <span>{s.name}</span>
                        <Dots value={s.research} label="Research" />
                      </button>
                      <button className="icon-btn" aria-label={`Remove ${s.name} from ${g.name}`} onClick={() => dispatch({ type: 'ASSIGN', id: s.id, groupId: null })}>✕</button>
                    </li>
                  ))}
                  {size < 4 && unassigned.length > 0 && (
                    <li>
                      <select className="input input-sm add-member" value="" onChange={(e) => e.target.value && dispatch({ type: 'ASSIGN', id: e.target.value, groupId: g.id })} aria-label={`Add student to ${g.name}`}>
                        <option value="">+ Add student</option>
                        {unassigned.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.domain})</option>)}
                      </select>
                    </li>
                  )}
                </ul>

                <footer className="squad-foot">
                  <span className="muted small">{sessions.length} classes planned</span>
                  <div className="row">
                    <button className="btn btn-sm" onClick={() => setPlanFor(g)}>Plan classes</button>
                    <ColorPicker value={g.color} onChange={(color) => dispatch({ type: 'UPDATE_GROUP', id: g.id, patch: { color } })} />
                    <button
                      className="icon-btn"
                      aria-label={`Delete ${g.name}`}
                      onClick={() => {
                        if (confirm(`Delete ${g.name}? Its students go back to "waiting" and its classes are removed.`)) {
                          dispatch({ type: 'DELETE_GROUP', id: g.id }); notify(`Deleted ${g.name}`)
                        }
                      }}
                    >🗑</button>
                  </div>
                </footer>
              </article>
            )
          })}
        </div>
      ) : (
        <p className="muted pad">No squads yet. Use “Make squads automatically” above.</p>
      )}

      <Modal open={!!preview} onClose={() => setPreview(null)} title="Squad preview">
        {preview && <Preview preview={preview} students={state.students} onCancel={() => setPreview(null)} onApply={() => {
          dispatch({ type: 'APPLY_AUTO_GROUPS', result: preview.result, replace: preview.replace })
          notify(`Made ${preview.result.groups.length} squads`)
          setPreview(null)
        }} />}
      </Modal>

      <PlanModal group={planFor} onClose={() => setPlanFor(null)} />
      <StudentDrawer id={openStudent} onClose={() => setOpenStudent(null)} />
    </div>
  )
}

function ColorPicker({ value, onChange }) {
  const i = GROUP_COLORS.indexOf(value)
  return (
    <button
      className={`swatch bg-${value}`}
      aria-label="Change squad colour"
      title="Change colour"
      onClick={() => onChange(GROUP_COLORS[(i + 1) % GROUP_COLORS.length])}
    />
  )
}

function Preview({ preview, students, onApply, onCancel }) {
  const byId = Object.fromEntries(students.map((s) => [s.id, s]))
  const { groups, leftovers } = preview.result
  return (
    <div>
      <p>
        {groups.length
          ? `${groups.length} squads from ${preview.pool} students.`
          : 'No squads could be made with these settings. Try turning off “Shared free time”.'}
        {leftovers.length > 0 && ` ${leftovers.length} couldn't be matched and will wait for you to place them.`}
      </p>
      <ul className="preview-list">
        {groups.map((g, i) => (
          <li key={i}>
            <b>{g.domain}</b>
            <span className="muted">{g.day ? `${g.day} ${g.slot}` : 'Time not fixed'}</span>
            <span>{g.memberIds.map((id) => byId[id]?.name).join(', ')}</span>
          </li>
        ))}
      </ul>
      {leftovers.length > 0 && (
        <p className="muted small">Waiting: {leftovers.map((s) => s.name).join(', ')}</p>
      )}
      {preview.replace && <p className="warn-text">Redoing removes the current squads and their planned classes.</p>}
      <footer className="modal-foot">
        <button className="btn" onClick={onCancel}>Cancel</button>
        <button className="btn btn-primary" disabled={!groups.length} onClick={onApply}>Create squads</button>
      </footer>
    </div>
  )
}

export function PlanModal({ group, onClose }) {
  const { dispatch, notify } = useStore()
  const [f, setF] = useState({ start: today(), weeks: 8, time: '', topic: 'Week {n}' })
  if (!group) return <Modal open={false} onClose={onClose} title="" />

  const day = group.day || 'Sat'
  const time = f.time || SLOT_TIME[group.slot] || '18:00'

  const create = (e) => {
    e.preventDefault()
    const first = nextDay(f.start, day)
    const sessions = Array.from({ length: Number(f.weeks) }, (_, i) => ({
      id: newId(),
      groupId: group.id,
      date: addDays(first, i * 7),
      time,
      topic: f.topic.replace('{n}', i + 1),
      status: 'planned',
      records: {},
    }))
    dispatch({ type: 'ADD_SESSIONS', sessions })
    notify(`Planned ${sessions.length} classes for ${group.name}`)
    onClose()
  }

  return (
    <Modal open onClose={onClose} title={`Plan classes for ${group.name}`}>
      <form className="form" onSubmit={create}>
        <p className="muted">One online class every {day}{group.day ? '' : ' (set a day on the squad to change this)'}.</p>
        <div className="two-col">
          <Field label="Starting from"><input className="input" type="date" required value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></Field>
          <Field label="Number of weeks"><input className="input" type="number" min="1" max="52" value={f.weeks} onChange={(e) => setF({ ...f, weeks: e.target.value })} /></Field>
          <Field label="Time"><input className="input" type="time" value={time} onChange={(e) => setF({ ...f, time: e.target.value })} /></Field>
          <Field label="Class title" hint="{n} becomes the week number"><input className="input" value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })} /></Field>
        </div>
        <footer className="modal-foot">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary">Plan {f.weeks} classes</button>
        </footer>
      </form>
    </Modal>
  )
}
