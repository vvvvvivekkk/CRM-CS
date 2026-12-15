// io.js — getting data in and out: Excel/CSV files, Google Sheet links, backups.
import * as XLSX from 'xlsx'
import { mapHeaders, rowToStudent, STAGES } from './fields'

export function rowsToStudents(rows) {
  if (!rows.length) return []
  const headerMap = mapHeaders(Object.keys(rows[0]))
  return rows.map((r) => rowToStudent(r, headerMap)).filter(Boolean)
}

// Read an uploaded .xlsx / .csv file (first sheet).
export async function readFile(file) {
  const buf = await file.arrayBuffer()
  const wb = XLSX.read(buf, { type: 'array' })
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '', raw: false })
  return rowsToStudents(rows)
}

// Google Sheet: accept a "Publish to web" CSV link, or a normal sheet link we can turn into one.
export function toCsvUrl(url) {
  const u = url.trim()
  if (/output=csv|format=csv/.test(u)) return u
  const id = u.match(/\/spreadsheets\/d\/([^/]+)/)?.[1]
  if (!id || id === 'e') return u
  const gid = u.match(/[#&?]gid=(\d+)/)?.[1] ?? '0'
  return `https://docs.google.com/spreadsheets/d/${id}/export?format=csv&gid=${gid}`
}

export async function fetchSheet(url) {
  const res = await fetch(toCsvUrl(url))
  if (!res.ok) throw new Error(`The sheet returned ${res.status}. Check that it is published to the web as CSV.`)
  const text = await res.text()
  if (text.trim().startsWith('<')) throw new Error('That link opened a web page, not a CSV. Use File → Share → Publish to web → CSV.')
  const wb = XLSX.read(text, { type: 'string' })
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '', raw: false })
  return rowsToStudents(rows)
}

function download(blob, name) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

const stamp = () => new Date().toISOString().slice(0, 10)

export function exportBackup(state) {
  download(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }), `crm-cs-backup-${stamp()}.json`)
}

export async function readBackup(file) {
  const data = JSON.parse(await file.text())
  if (!Array.isArray(data.students)) throw new Error('This file is not a CRM-CS backup.')
  return data
}

// Excel report with 3 tabs: Students, Groups, Attendance.
export function exportExcel(state, statsFor) {
  const groupName = Object.fromEntries(state.groups.map((g) => [g.id, g.name]))
  const students = state.students.map((s) => {
    const st = statsFor(s.id)
    return {
      Name: s.name, Phone: s.phone, Email: s.email, Status: s.status, 'College / Company': s.org,
      Domain: s.domain, 'Research (0-5)': s.research, 'Coding (0-5)': s.coding,
      Group: groupName[s.groupId] || 'Unassigned', Stage: STAGES[s.stage],
      'Attendance %': st.attendance ?? '', 'Avg score': st.avgScore ?? '',
      Days: s.days.join(', '), Slots: s.slots.join(', '), Notes: s.notes,
    }
  })
  const groups = state.groups.map((g) => ({
    Group: g.name, Domain: g.domain, Day: g.day || '', Slot: g.slot || '',
    Members: state.students.filter((s) => s.groupId === g.id).map((s) => s.name).join(', '),
  }))
  const attendance = []
  for (const x of state.sessions) {
    for (const s of state.students.filter((st) => st.groupId === x.groupId)) {
      const r = x.records?.[s.id] || {}
      attendance.push({
        Date: x.date, Time: x.time, Group: groupName[x.groupId], Topic: x.topic, Status: x.status,
        Student: s.name, Present: r.present ? 'Yes' : x.status === 'done' ? 'No' : '', Score: r.score ?? '', Note: r.note ?? '',
      })
    }
  }
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(students), 'Students')
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(groups), 'Groups')
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(attendance), 'Attendance')
  XLSX.writeFile(wb, `crm-cs-report-${stamp()}.xlsx`)
}
