import { useRef, useState } from 'react'
import { useStore, studentStats } from '../lib/store'
import { readFile, fetchSheet, exportBackup, readBackup, exportExcel } from '../lib/io'
import { Field } from '../components/ui'

export default function Import() {
  const { state, dispatch, notify } = useStore()
  const [url, setUrl] = useState(state.settings.sheetUrl || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [drag, setDrag] = useState(false)
  const fileRef = useRef(null)
  const backupRef = useRef(null)

  const add = (students, from) => {
    if (!students.length) throw new Error(`No students found in ${from}. Check that it has a "Full name" column.`)
    dispatch({
      type: 'UPSERT_STUDENTS',
      students,
      report: ({ added, updated }) => notify(`${added} new, ${updated} updated from ${from}`),
    })
  }

  const run = async (fn) => {
    setBusy(true); setError('')
    try { await fn() } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  const onFile = (file) => file && run(async () => add(await readFile(file), file.name))

  return (
    <div className="import">
      <header className="page-head"><h1>Import and backup</h1></header>

      {error && <p className="error" role="alert">{error}</p>}

      <section className="panel">
        <h2>Upload a spreadsheet</h2>
        <p className="muted">Excel (.xlsx) or CSV, downloaded from the form's Google Sheet. People already in the list (same email or phone) get updated instead of added twice.</p>
        <button
          className={`drop ${drag ? 'is-drag' : ''}`}
          onClick={() => fileRef.current.click()}
          onDragOver={(e) => { e.preventDefault(); setDrag(true) }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); onFile(e.dataTransfer.files[0]) }}
          disabled={busy}
        >
          <b>{busy ? 'Reading…' : 'Drop the file here or tap to choose'}</b>
          <span>.xlsx, .xls or .csv</span>
        </button>
        <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(e) => { onFile(e.target.files[0]); e.target.value = '' }} />
        <button className="link" onClick={() => run(async () => {
          const res = await fetch(`${import.meta.env.BASE_URL}sample-responses.csv`)
          add(await readFile(new File([await res.blob()], 'sample.csv')), 'the sample data')
        })}>Try it with 10 sample students</button>
      </section>

      <section className="panel">
        <h2>Sync from Google Sheet</h2>
        <p className="muted">In the responses sheet: File → Share → Publish to web → choose the sheet → CSV → Publish. Paste that link here and press Sync whenever new responses come in.</p>
        <form className="row" onSubmit={(e) => {
          e.preventDefault()
          dispatch({ type: 'SETTINGS', patch: { sheetUrl: url } })
          run(async () => add(await fetchSheet(url), 'Google Sheet'))
        }}>
          <input className="input grow" type="url" required placeholder="https://docs.google.com/spreadsheets/d/e/.../pub?output=csv" value={url} onChange={(e) => setUrl(e.target.value)} aria-label="Published Google Sheet CSV link" />
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Syncing…' : 'Sync'}</button>
        </form>
      </section>

      <section className="panel">
        <h2>Download</h2>
        <p className="muted">Everything is saved in this browser only. Download a backup now and then, and before switching devices.</p>
        <div className="row wrap">
          <button className="btn btn-primary" onClick={() => exportExcel(state, (id) => studentStats(state, id))}>Excel report</button>
          <button className="btn" onClick={() => exportBackup(state)}>Backup file</button>
          <button className="btn" onClick={() => backupRef.current.click()}>Restore from backup</button>
          <input ref={backupRef} type="file" accept=".json" hidden onChange={(e) => {
            const f = e.target.files[0]; e.target.value = ''
            f && run(async () => {
              const data = await readBackup(f)
              if (confirm(`Replace everything with this backup (${data.students.length} students)?`)) {
                dispatch({ type: 'RESTORE', data }); notify('Backup restored')
              }
            })
          }} />
        </div>
      </section>

      <section className="panel panel-danger">
        <h2>Start over</h2>
        <Field label="Deletes every student, squad and class from this browser.">
          <button className="btn btn-danger" onClick={() => {
            if (confirm('Delete all data? Download a backup first if you might need it.')) { dispatch({ type: 'RESET' }); notify('All data deleted') }
          }}>Delete all data</button>
        </Field>
      </section>
    </div>
  )
}
