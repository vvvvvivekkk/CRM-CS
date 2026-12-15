import { useRef, useState } from 'react'
import { useStore, studentStats, makeCohort } from '../lib/store'
import { readFile, exportBackup, readBackup, exportExcel, rowsToStudents } from '../lib/io'
import { call } from '../lib/api'

// "Setup" page: cohorts, getting students in, backups, account.
export default function Import() {
  const { state, full, dispatch, notify, cohort, setCohortId, cloud, session } = useStore()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [drag, setDrag] = useState(false)
  const [newName, setNewName] = useState('')
  const fileRef = useRef(null)
  const backupRef = useRef(null)

  const add = (students, from) => {
    if (!students.length) throw new Error(`No students found in ${from}. Check that it has a "Full name" column.`)
    dispatch({
      type: 'UPSERT_STUDENTS',
      students,
      report: ({ added, updated }) => notify(`${added} new, ${updated} updated in ${cohort.name}`),
    })
  }

  const run = async (fn) => {
    setBusy(true); setError('')
    try { await fn() } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  const onFile = (file) => file && run(async () => add(await readFile(file), file.name))

  const createCohort = (e) => {
    e.preventDefault()
    const name = newName.trim()
    if (!name) return
    const c = makeCohort(name)
    dispatch({ type: 'ADD_COHORT', cohort: c })
    setCohortId(c.id)
    setNewName('')
    notify(`Created ${name}. It's now selected.`)
  }

  const counts = (id) => ({
    students: full.students.filter((s) => s.cohortId === id).length,
    groups: full.groups.filter((g) => g.cohortId === id).length,
  })

  return (
    <div className="import">
      <header className="page-head"><h1>Setup</h1></header>

      {error && <p className="error" role="alert">{error}</p>}

      <section className="panel">
        <h2>Cohorts</h2>
        <p className="muted">Each cohort has its own students, squads and classes. Pick one from the switcher in the menu.</p>
        <ul className="cohort-list">
          {full.cohorts.map((c) => {
            const n = counts(c.id)
            const on = c.id === cohort.id
            return (
              <li key={c.id} className={on ? 'is-current' : ''}>
                <input
                  className="cohort-name"
                  value={c.name}
                  onChange={(e) => dispatch({ type: 'UPDATE_COHORT', id: c.id, patch: { name: e.target.value } })}
                  aria-label="Cohort name"
                />
                <span className="muted small">{n.students} students, {n.groups} squads</span>
                <span className={`tag ${c.status === 'done' ? '' : 'bg-mint'}`}>{c.status === 'done' ? 'Finished' : 'Running'}</span>
                <div className="row">
                  {!on && <button className="btn btn-sm" onClick={() => setCohortId(c.id)}>Open</button>}
                  <button className="btn btn-sm" onClick={() => dispatch({ type: 'UPDATE_COHORT', id: c.id, patch: { status: c.status === 'done' ? 'active' : 'done' } })}>
                    {c.status === 'done' ? 'Reopen' : 'Mark finished'}
                  </button>
                  {full.cohorts.length > 1 && (
                    <button
                      className="icon-btn"
                      aria-label={`Delete ${c.name}`}
                      onClick={() => {
                        if (confirm(`Delete ${c.name} with its ${n.students} students, squads and classes? This can't be undone.`)) {
                          dispatch({ type: 'DELETE_COHORT', id: c.id })
                          if (on) setCohortId(full.cohorts.find((x) => x.id !== c.id).id)
                          notify(`Deleted ${c.name}`)
                        }
                      }}
                    >🗑</button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
        <form className="row" onSubmit={createCohort}>
          <input className="input grow" placeholder="New cohort name, e.g. Jan 2027 batch" value={newName} onChange={(e) => setNewName(e.target.value)} aria-label="New cohort name" />
          <button className="btn btn-primary">Create cohort</button>
        </form>
      </section>

      <section className="panel">
        <h2>Add students to {cohort.name}</h2>
        {cloud && (
          <div className="pull">
            <div>
              <b>From the Google Form</b>
              <p className="muted small">Reads the “Form Responses” tab of your sheet. People already in this cohort (same email or phone) are updated, not added twice.</p>
            </div>
            <button className="btn btn-primary" disabled={busy} onClick={() => run(async () => {
              const res = await call(session, 'responses')
              if (!res.rows.length) throw new Error('No form responses found. Link the form to this sheet: in the form, Responses → Link to Sheets → Select existing spreadsheet.')
              add(rowsToStudents(res.rows), 'the form')
            })}>{busy ? 'Pulling…' : 'Pull form responses'}</button>
          </div>
        )}
        <button
          className={`drop ${drag ? 'is-drag' : ''}`}
          onClick={() => fileRef.current.click()}
          onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); onFile(e.dataTransfer.files[0]) }}
          disabled={busy}
        >
          <b>{busy ? 'Reading…' : 'Or drop an Excel / CSV file here'}</b>
          <span>.xlsx, .xls or .csv with the form's columns</span>
        </button>
        <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(e) => { onFile(e.target.files[0]); e.target.value = '' }} />
        <button className="link" onClick={() => run(async () => {
          const res = await fetch(`${import.meta.env.BASE_URL}sample-responses.csv`)
          add(await readFile(new File([await res.blob()], 'sample.csv')), 'the sample data')
        })}>Add 10 sample students to try things out</button>
      </section>

      <section className="panel">
        <h2>Download</h2>
        <p className="muted">
          {cloud
            ? 'Everything is saved in your Google Sheet automatically. The Excel report is a tidy copy of this cohort.'
            : 'You are not signed in, so data is saved in this browser only. Download a backup now and then.'}
        </p>
        <div className="row wrap">
          <button className="btn btn-primary" onClick={() => exportExcel(state, (id) => studentStats(state, id))}>Excel report for {cohort.name}</button>
          <button className="btn" onClick={() => exportBackup(full)}>Full backup file</button>
          <button className="btn" onClick={() => backupRef.current.click()}>Restore from backup</button>
          <input ref={backupRef} type="file" accept=".json" hidden onChange={(e) => {
            const f = e.target.files[0]; e.target.value = ''
            f && run(async () => {
              const data = await readBackup(f)
              if (confirm(`Replace ALL cohorts with this backup (${data.students.length} students)?`)) {
                dispatch({ type: 'RESTORE', data }); notify('Backup restored')
              }
            })
          }} />
        </div>
      </section>

      <section className="panel panel-danger">
        <h2>Clear {cohort.name}</h2>
        <p className="muted">Removes every student, squad and class in this cohort only.</p>
        <div>
          <button className="btn btn-danger" onClick={() => {
            if (confirm(`Remove all students, squads and classes from ${cohort.name}?`)) {
              for (const g of state.groups) dispatch({ type: 'DELETE_GROUP', id: g.id })
              for (const s of state.students) dispatch({ type: 'DELETE_STUDENT', id: s.id })
              notify(`${cohort.name} cleared`)
            }
          }}>Clear this cohort</button>
        </div>
      </section>
    </div>
  )
}
