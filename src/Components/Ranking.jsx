import { useEffect, useRef, useState } from 'react'
import { loadRanking, placeOf } from '../data/ranking'

const notes = {
  device: 'Best shifts on this device.',
  offline: 'The online ranking can’t be reached. These are the shifts on this device.',
}

// The list itself. Give it a new `key` to load it again.
export function RankingList({ show, name }) {
  const [data, setData] = useState(null)

  useEffect(() => {
    let alive = true
    loadRanking().then((d) => alive && setData(d))
    return () => {
      alive = false
    }
  }, [])

  if (!data) return <p className="rank-note" role="status">Loading the ranking</p>
  const { rows, source } = data
  const mine = name ? placeOf(rows, name) : 0
  const listed = rows.slice(0, show).map((r, i) => ({ ...r, place: i + 1 }))
  if (mine > show) listed.push({ ...rows[mine - 1], place: mine })

  return (
    <>
      {listed.length ? (
        <ol className="rank-list">
          {listed.map((r) => (
            <li key={r.place} className={r.place === mine ? 'is-me' : ''} data-place={r.place}>
              <b>{r.place}</b>
              <span>{r.name}</span>
              <span className="rank-trips">{r.trips} {r.trips === 1 ? 'trip' : 'trips'}</span>
              <strong>₱{r.pesos}</strong>
            </li>
          ))}
        </ol>
      ) : (
        <p className="rank-note">No shifts yet. Play Pasada and take first place.</p>
      )}
      {notes[source] && (listed.length > 0 || source === 'offline') && <p className="rank-note">{notes[source]}</p>}
    </>
  )
}

export function RankingPanel({ onClose, onPlay }) {
  const box = useRef(null)
  useEffect(() => {
    const el = box.current
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={box}
      className="rank-panel"
      aria-labelledby="rank-title"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div>
        <h2 id="rank-title">Pasada ranking</h2>
        <RankingList show={10} />
        <div className="dialog-actions">
          <button type="button" className="key-button is-main" onClick={onPlay}>Play Pasada</button>
          <button type="button" className="key-button" onClick={onClose}>Close</button>
        </div>
      </div>
    </dialog>
  )
}
