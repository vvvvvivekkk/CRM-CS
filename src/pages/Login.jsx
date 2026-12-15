import { useState } from 'react'
import { BUILT_IN_URL, call, rememberSession, savedUrl } from '../lib/api'
import { Field } from '../components/ui'

export default function Login({ onLogin, message }) {
  const [url, setUrl] = useState(savedUrl())
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(message || '')
  const [show, setShow] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    const session = { mode: 'cloud', url: url.trim(), password }
    try {
      await call(session, 'ping')
      rememberSession(session, remember)
      onLogin(session)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const tryLocal = () => {
    const session = { mode: 'local' }
    rememberSession(session, false)
    onLogin(session)
  }

  return (
    <main className="login">
      <section className="login-card">
        <div className="brand-mark big" aria-hidden="true">cs</div>
        <h1>Class Squad</h1>
        <p className="muted">Sign in to manage your cohorts, squads and weekend classes.</p>

        <form className="form" onSubmit={submit}>
          {!BUILT_IN_URL && (
            <Field label="Google Sheet script link" hint="The Web app link from Apps Script, ending in /exec. You only enter it once.">
              <input className="input" type="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://script.google.com/macros/s/…/exec" />
            </Field>
          )}
          <Field label="Password">
            <div className="pass-wrap">
              <input className="input" type={show ? 'text' : 'password'} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
              <button type="button" className="link pass-toggle" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
            </div>
          </Field>
          <label className="switch"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /><span>Keep me signed in on this device</span></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Checking…' : 'Sign in'}</button>
        </form>

        <button className="link small" onClick={tryLocal}>Try without signing in (data stays on this device)</button>
      </section>
    </main>
  )
}
