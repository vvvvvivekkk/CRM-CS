/**
 * Class Squad — Google Sheet "backend".
 *
 * What this is: a small program that Google runs inside your spreadsheet.
 * The website sends it requests (load data, save data, read form responses).
 * It only answers if the request carries the right password.
 *
 * Setup (once):
 * 1. In the sheet: Extensions → Apps Script. Paste this whole file into Code.gs. Save.
 * 2. Project Settings (gear icon) → Script Properties → Add property:
 *      APP_PASSWORD = the password the teacher will use
 * 3. Deploy → New deployment → type "Web app"
 *      Execute as: Me      Who has access: Anyone
 *    Copy the Web app URL (ends in /exec). That URL goes into the website.
 * After changing this code: Deploy → Manage deployments → edit → Version: New version → Deploy.
 */

// One tab per kind of data. "json" holds the full record; the other columns are there so the sheet is readable.
const TABS = {
  Cohorts: ['id', 'name', 'status', 'startDate', 'json'],
  Students: ['id', 'cohortId', 'name', 'phone', 'email', 'domain', 'research', 'coding', 'groupId', 'stage', 'json'],
  Squads: ['id', 'cohortId', 'name', 'domain', 'day', 'slot', 'json'],
  Classes: ['id', 'cohortId', 'groupId', 'date', 'time', 'topic', 'status', 'json'],
}
const KEY_OF_TAB = { Cohorts: 'cohorts', Students: 'students', Squads: 'groups', Classes: 'sessions' }

function doGet() {
  return json_({ ok: true, app: 'class-squad', message: 'The script is running. Use the website to sign in.' })
}

function doPost(e) {
  try {
    const req = JSON.parse(e.postData.contents || '{}')
    if (!checkPassword_(req.password)) {
      Utilities.sleep(1200) // slows down password guessing
      return json_({ ok: false, error: 'Wrong password.' })
    }
    if (req.action === 'ping') return json_({ ok: true })
    if (req.action === 'load') return json_({ ok: true, data: readAll_(), version: getVersion_() })
    if (req.action === 'save') return save_(req)
    if (req.action === 'responses') return json_({ ok: true, rows: readResponses_() })
    return json_({ ok: false, error: 'Unknown action.' })
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) })
  }
}

function checkPassword_(given) {
  const real = PropertiesService.getScriptProperties().getProperty('APP_PASSWORD')
  if (!real) throw new Error('No password set yet. Add APP_PASSWORD in Project Settings → Script Properties.')
  return typeof given === 'string' && given === real
}

function getVersion_() {
  return Number(PropertiesService.getScriptProperties().getProperty('DATA_VERSION') || 0)
}

function save_(req) {
  const lock = LockService.getScriptLock()
  lock.waitLock(20000)
  try {
    const current = getVersion_()
    // Someone else (another device) saved since this device loaded → don't overwrite their work.
    if (typeof req.version === 'number' && req.version !== current) {
      return json_({ ok: false, conflict: true, error: 'Data changed on another device.', version: current })
    }
    writeAll_(req.data || {})
    const next = current + 1
    PropertiesService.getScriptProperties().setProperty('DATA_VERSION', String(next))
    return json_({ ok: true, version: next })
  } finally {
    lock.releaseLock()
  }
}

function sheet_(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet()
  let sh = ss.getSheetByName(name)
  if (!sh) {
    sh = ss.insertSheet(name)
    sh.getRange(1, 1, 1, TABS[name].length).setValues([TABS[name]]).setFontWeight('bold')
    sh.setFrozenRows(1)
  }
  return sh
}

function readAll_() {
  const out = { cohorts: [], students: [], groups: [], sessions: [] }
  Object.keys(TABS).forEach(function (name) {
    const sh = sheet_(name)
    const last = sh.getLastRow()
    if (last < 2) return
    const cols = TABS[name]
    const jsonCol = cols.indexOf('json')
    const values = sh.getRange(2, 1, last - 1, cols.length).getValues()
    values.forEach(function (row) {
      if (!row[jsonCol]) return
      try { out[KEY_OF_TAB[name]].push(JSON.parse(row[jsonCol])) } catch (err) { /* skip broken row */ }
    })
  })
  const settings = PropertiesService.getScriptProperties().getProperty('APP_SETTINGS')
  out.settings = settings ? JSON.parse(settings) : {}
  return out
}

function writeAll_(data) {
  Object.keys(TABS).forEach(function (name) {
    const cols = TABS[name]
    const list = data[KEY_OF_TAB[name]] || []
    const rows = list.map(function (item) {
      return cols.map(function (c) {
        if (c === 'json') return JSON.stringify(item)
        const v = item[c]
        return v === null || v === undefined ? '' : (typeof v === 'object' ? JSON.stringify(v) : v)
      })
    })
    const sh = sheet_(name)
    const last = sh.getLastRow()
    if (last > 1) sh.getRange(2, 1, last - 1, cols.length).clearContent()
    if (rows.length) sh.getRange(2, 1, rows.length, cols.length).setValues(rows)
  })
  if (data.settings) {
    PropertiesService.getScriptProperties().setProperty('APP_SETTINGS', JSON.stringify(data.settings))
  }
}

// Reads the Google Form responses tab (the one named "Form Responses 1", "Form responses 2", …).
function readResponses_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet()
  const sh = ss.getSheets().filter(function (s) { return /form\s*responses/i.test(s.getName()) })[0]
  if (!sh) return []
  const values = sh.getDataRange().getDisplayValues()
  if (values.length < 2) return []
  const headers = values[0]
  return values.slice(1).map(function (row) {
    const obj = {}
    headers.forEach(function (h, i) { if (h) obj[h] = row[i] })
    return obj
  })
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON)
}
