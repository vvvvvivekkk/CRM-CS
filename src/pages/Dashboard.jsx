import { useMemo } from 'react'
import { useStore, studentStats } from '../lib/store'
import { STAGES, DOMAINS } from '../lib/fields'
import { today, addDays, weekStart, pretty, prettyTime } from '../lib/dates'
import { Avatar, Empty } from '../components/ui'

const DOMAIN_COLORS = ['pink', 'mint', 'butter', 'cobalt', 'peach', 'lilac', 'sky', 'ink']

export default function Dashboard({ go }) {
  const { state, cohort } = useStore()
  const { students, groups, sessions } = state

  const data = useMemo(() => {
    const t = today()
    const ws = weekStart(t)
    const we = addDays(ws, 6)
    const done = sessions.filter((x) => x.status === 'done')
    let marks = 0, present = 0
    for (const x of done) for (const r of Object.values(x.records || {})) { marks++; if (r.present) present++ }

    const domainCount = {}
    for (const s of students) domainCount[s.domain] = (domainCount[s.domain] || 0) + 1
    const domains = Object.entries(domainCount).sort((a, b) => b[1] - a[1])

    const levels = [0, 0, 0, 0, 0, 0]
    for (const s of students) levels[s.research]++

    const stages = STAGES.map((_, i) => students.filter((s) => s.stage === i).length)

    const upcoming = sessions
      .filter((x) => x.status === 'planned' && x.date >= t)
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
      .slice(0, 5)

    const attention = students
      .map((s) => ({ s, st: studentStats(state, s.id) }))
      .filter(({ s, st }) => !s.groupId || (st.total >= 2 && st.attendance < 60))
      .slice(0, 6)

    return {
      thisWeek: sessions.filter((x) => x.date >= ws && x.date <= we && x.status !== 'cancelled').length,
      attendance: marks ? Math.round((present / marks) * 100) : null,
      unassigned: students.filter((s) => !s.groupId).length,
      domains, levels, stages, upcoming, attention,
    }
  }, [state, students, sessions])

  if (!students.length) {
    return (
      <Empty
        title={`No students in ${cohort.name} yet`}
        action={<button className="btn btn-primary" onClick={() => go('import')}>Import students</button>}
      >
        Bring in the Google Form responses or an Excel sheet and your dashboard fills itself.
      </Empty>
    )
  }

  const group = (id) => groups.find((g) => g.id === id)
  const maxLevel = Math.max(1, ...data.levels)

  return (
    <div className="dash">
      <section className="hero">
        <h1>
          {data.thisWeek
            ? `${data.thisWeek} ${data.thisWeek === 1 ? 'class' : 'classes'} this week`
            : 'No classes planned this week'}
        </h1>
        <p className="hero-sub">
          {cohort.name}: {students.length} students in {groups.length} {groups.length === 1 ? 'squad' : 'squads'}
          {data.unassigned ? `, ${data.unassigned} still waiting for a squad` : ', everyone placed'}.
        </p>
      </section>

      <section className="stats" aria-label="Quick stats">
        <button className="stat bg-pink" onClick={() => go('students')}>
          <b>{students.length}</b><span>students</span>
        </button>
        <button className="stat bg-mint" onClick={() => go('groups')}>
          <b>{groups.length}</b><span>squads</span>
        </button>
        <button className="stat bg-butter" onClick={() => go('groups')}>
          <b>{data.unassigned}</b><span>unassigned</span>
        </button>
        <button className="stat bg-cobalt" onClick={() => go('schedule')}>
          <b>{data.attendance == null ? '–' : `${data.attendance}%`}</b><span>attendance</span>
        </button>
      </section>

      <div className="dash-grid">
        <section className="panel">
          <header className="panel-head">
            <h2>Up next</h2>
            <button className="link" onClick={() => go('schedule')}>Open schedule</button>
          </header>
          {data.upcoming.length ? (
            <ul className="ticket-list">
              {data.upcoming.map((x) => {
                const g = group(x.groupId)
                return (
                  <li key={x.id} className={`ticket edge-${g?.color}`}>
                    <div className="ticket-when">
                      <b>{pretty(x.date)}</b>
                      <span>{prettyTime(x.time)}</span>
                    </div>
                    <div className="ticket-what">
                      <b>{g?.name}</b>
                      <span>{x.topic || 'Topic not set'}</span>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="muted">Nothing planned. Open a squad and press “Plan classes”.</p>
          )}
        </section>

        <section className="panel">
          <header className="panel-head"><h2>Who needs a nudge</h2></header>
          {data.attention.length ? (
            <ul className="people">
              {data.attention.map(({ s, st }) => (
                <li key={s.id}>
                  <Avatar name={s.name} size="sm" />
                  <span className="people-name">{s.name}</span>
                  <span className={`tag ${s.groupId ? 'tag-warn' : ''}`}>
                    {s.groupId ? `${st.attendance}% attendance` : 'No squad'}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Everyone is placed and showing up.</p>
          )}
        </section>

        <section className="panel">
          <header className="panel-head"><h2>Domains</h2></header>
          <div className="stack-bar" role="img" aria-label="Students per domain">
            {data.domains.map(([d, n]) => (
              <span
                key={d}
                className={`bg-${DOMAIN_COLORS[DOMAINS.indexOf(d) >= 0 ? DOMAINS.indexOf(d) : 7]}`}
                style={{ flexGrow: n }}
                title={`${d}: ${n}`}
              />
            ))}
          </div>
          <ul className="legend">
            {data.domains.map(([d, n]) => (
              <li key={d}>
                <i className={`bg-${DOMAIN_COLORS[DOMAINS.indexOf(d) >= 0 ? DOMAINS.indexOf(d) : 7]}`} />
                {d} <b>{n}</b>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <header className="panel-head"><h2>Research experience</h2></header>
          <div className="bars" role="img" aria-label="Students by research experience, 0 to 5">
            {data.levels.map((n, i) => (
              <div key={i} className="bar-col">
                <span className="bar-n">{n}</span>
                <span className="bar" style={{ height: `${(n / maxLevel) * 100}%` }} />
                <span className="bar-l">{i}</span>
              </div>
            ))}
          </div>
          <p className="muted small">0 = never read a paper, 5 = published</p>
        </section>

        <section className="panel panel-wide">
          <header className="panel-head"><h2>Research journey</h2></header>
          <ol className="journey">
            {STAGES.map((st, i) => (
              <li key={st} className={data.stages[i] ? 'has' : ''}>
                <b>{data.stages[i]}</b>
                <span>{st}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  )
}
