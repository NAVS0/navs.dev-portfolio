// Pasada's online ranking. Leave both empty to keep scores on each player's
// own device. To share one ranking between all players:
//   1. Run supabase/pasada_scores.sql in your Supabase project's SQL Editor.
//   2. Paste the project URL and the PUBLISHABLE key below.
// The publishable key is meant to be public. Never put a secret or
// service_role key here: everyone who opens the site can read this file.
export const SUPABASE_URL = 'https://dlkidhynynywzicbxvfe.supabase.co' // https://your-project.supabase.co
export const SUPABASE_KEY = 'sb_publishable_YBeBR7V2-KagMFLrfiY3Zw_pMfyj-xn' // sb_publishable_...

export const isOnline = Boolean(SUPABASE_URL && SUPABASE_KEY)

const SCORES = 'pasada-ranking'
const NAME = 'pasada-name'
const TABLE = `${SUPABASE_URL.replace(/\/+$/, '')}/rest/v1/pasada_scores`

const read = (key, empty) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? empty
  } catch {
    return empty
  }
}
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch { /* Private mode: nothing is kept after the page closes. */ }
}

export const lastName = () => String(read(NAME, ''))
export const cleanName = (name) => name.replace(/\s+/g, ' ').trim().slice(0, 12)
const same = (a, b) => a.toLowerCase() === b.toLowerCase()

// Highest first, with only the best shift of each nickname.
function bestOfEach(rows) {
  const seen = new Set()
  return [...rows]
    .sort((a, b) => b.pesos - a.pesos)
    .filter(({ name }) => !seen.has(name.toLowerCase()) && seen.add(name.toLowerCase()))
}

async function ask(query, options = {}) {
  const res = await fetch(TABLE + query, {
    ...options,
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', ...options.headers },
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error(`Ranking answered ${res.status}`)
  return res
}

const localRows = () => {
  const rows = read(SCORES, [])
  return Array.isArray(rows) ? bestOfEach(rows) : []
}

// `source` says where the rows came from: 'online', 'device', or 'offline'
// when the online ranking is set up but could not be reached.
export async function loadRanking() {
  if (!isOnline) return { source: 'device', rows: localRows() }
  try {
    const res = await ask('?select=name,pesos,trips&order=pesos.desc,created_at.asc&limit=200')
    return { source: 'online', rows: bestOfEach(await res.json()) }
  } catch {
    return { source: 'offline', rows: localRows() }
  }
}

// Keeps the score on this device, and sends it online when that is set up.
// Returns false if it could not be sent.
export async function saveScore({ name, pesos, trips }) {
  write(NAME, name)
  if (isOnline) {
    try {
      await ask('', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ name, pesos, trips }) })
    } catch {
      return false
    }
  }
  write(SCORES, bestOfEach([...localRows(), { name, pesos, trips }]).slice(0, 50))
  return true
}

export const placeOf = (rows, name) => rows.findIndex((r) => same(r.name, name)) + 1
