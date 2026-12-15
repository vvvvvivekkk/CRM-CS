// api.js — talks to the Google Apps Script inside the teacher's Google Sheet.
//
// The script URL can be baked in when the site is built (VITE_API_URL) so the teacher only
// types the password. If it's not baked in, the login screen asks for it once.

const URL_KEY = 'crm-cs:api-url'
const PASS_KEY = 'crm-cs:pass'
const MODE_KEY = 'crm-cs:mode'

export const BUILT_IN_URL = import.meta.env.VITE_API_URL || ''

export function savedSession() {
  try {
    const mode = sessionStorage.getItem(MODE_KEY) || localStorage.getItem(MODE_KEY)
    if (mode === 'local') return { mode: 'local' }
    const url = BUILT_IN_URL || localStorage.getItem(URL_KEY)
    const password = sessionStorage.getItem(PASS_KEY) || localStorage.getItem(PASS_KEY)
    return url && password ? { mode: 'cloud', url, password } : null
  } catch {
    return null
  }
}

export function rememberSession(s, remember) {
  try {
    const store = remember ? localStorage : sessionStorage
    store.setItem(MODE_KEY, s.mode)
    if (s.mode === 'cloud') {
      if (!BUILT_IN_URL) localStorage.setItem(URL_KEY, s.url)
      store.setItem(PASS_KEY, s.password)
    }
  } catch { /* private mode: just don't remember */ }
}

export function forgetSession() {
  try {
    for (const st of [localStorage, sessionStorage]) { st.removeItem(PASS_KEY); st.removeItem(MODE_KEY) }
  } catch { /* ignore */ }
}

export const savedUrl = () => {
  try { return BUILT_IN_URL || localStorage.getItem(URL_KEY) || '' } catch { return BUILT_IN_URL }
}

// Sends {action, ...} to the script. Plain-text body avoids an extra browser "preflight" request
// that Apps Script can't answer.
export async function call(session, action, extra = {}) {
  let res
  try {
    res = await fetch(session.url, {
      method: 'POST',
      body: JSON.stringify({ action, password: session.password, ...extra }),
    })
  } catch {
    throw Object.assign(new Error('Could not reach the Google Sheet. Check the internet connection and the script link.'), { network: true })
  }
  let body
  try { body = await res.json() } catch {
    throw new Error('The script link did not answer like Class Squad. Check that it ends in /exec and is deployed for "Anyone".')
  }
  if (!body.ok) throw Object.assign(new Error(body.error || 'Something went wrong.'), body)
  return body
}
