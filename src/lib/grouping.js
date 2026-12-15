// grouping.js — the "auto make groups" logic.
//
// Plain-English version:
// 1. Split students by domain (NLP people with NLP people).
// 2. Inside a domain, find the day + time that the most students share (e.g. "Sat Evening").
// 3. Take those students, split them into groups of 4 or 3.
// 4. Repeat until no day+time is shared by at least 3 people.
// 5. Whoever is left goes to "Unassigned" so the teacher can place them by hand.

const score = (s) => s.research * 2 + s.coding // research matters more than coding

// Split n people into sizes of 4 and 3 only. 7 -> [4,3], 10 -> [4,3,3], 5 -> [4] (1 left over).
export function splitSizes(n, prefer = 4) {
  if (n < 3) return []
  const max = Math.floor(n / 4)
  const order = prefer === 4 ? [...Array(max + 1).keys()].reverse() : [...Array(max + 1).keys()]
  for (const fours of order) {
    const rest = n - fours * 4
    if (rest % 3 === 0) return [...Array(fours).fill(4), ...Array(rest / 3).fill(3)]
  }
  return [4] // only happens for n = 5
}

const combos = (s) => {
  const out = []
  for (const d of s.days) for (const t of s.slots) out.push(`${d}|${t}`)
  return out
}

function arrange(members, sizes, level) {
  const sorted = [...members].sort((a, b) => score(b) - score(a))
  if (level === 'mixed') {
    // "snake" deal like picking teams: 1-2-3-3-2-1 so each group gets a strong and a newer student
    const groups = sizes.map(() => [])
    const keys = sizes.map((_, i) => i)
    let next = 0
    for (let round = 0; next < sorted.length; round++) {
      const order = round % 2 === 0 ? keys : [...keys].reverse()
      for (const i of order) {
        if (next >= sorted.length) break
        if (groups[i].length < sizes[i]) groups[i].push(sorted[next++])
      }
    }
    return groups
  }
  // similar level: neighbours in the sorted list go together
  const groups = []
  let start = 0
  for (const size of sizes) { groups.push(sorted.slice(start, start + size)); start += size }
  return groups
}

export function autoGroup(students, { byDomain = true, byTime = true, level = 'similar', prefer = 4 } = {}) {
  const buckets = {}
  for (const s of students) {
    const key = byDomain ? s.domain : 'All'
    ;(buckets[key] ||= []).push(s)
  }

  const groups = []
  const leftovers = []

  for (const [domain, list] of Object.entries(buckets)) {
    let remaining = [...list]

    const take = (members, day, slot) => {
      const sizes = splitSizes(members.length, prefer)
      const used = sizes.reduce((a, b) => a + b, 0)
      if (!used) return false
      // people with fewer time options get a seat first; flexible people can be placed elsewhere
      const chosen = [...members].sort((a, b) => combos(a).length - combos(b).length).slice(0, used)
      for (const g of arrange(chosen, sizes, level)) {
        groups.push({ domain: byDomain ? domain : 'Mixed', day, slot, memberIds: g.map((s) => s.id) })
      }
      const ids = new Set(chosen.map((s) => s.id))
      remaining = remaining.filter((s) => !ids.has(s.id))
      return true
    }

    if (byTime) {
      for (;;) {
        const count = {}
        for (const s of remaining) for (const c of combos(s)) count[c] = (count[c] || 0) + 1
        const best = Object.entries(count).sort((a, b) => b[1] - a[1])[0]
        if (!best || best[1] < 3) break
        const [day, slot] = best[0].split('|')
        if (!take(remaining.filter((s) => combos(s).includes(best[0])), day, slot)) break
      }
    } else {
      take(remaining, null, null)
    }
    leftovers.push(...remaining)
  }

  return { groups, leftovers }
}
