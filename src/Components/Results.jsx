import { useEffect, useRef, useState } from 'react'
import { cleanName, isOnline, lastName, saveScore } from '../data/ranking'
import { RankingList } from './Ranking'

export default function Results({ pesos, trips, best, record, onAgain, onQuit }) {
  const box = useRef(null)
  const [name, setName] = useState(lastName)
  const [saved, setSaved] = useState('')
  const [state, setState] = useState('idle') // idle | saving | failed

  // Focus the panel, not a button: a player still holding Space for boost
  // would otherwise press it by accident.
  useEffect(() => {
    box.current.focus({ preventScroll: true })
  }, [])

  const save = async (e) => {
    e.preventDefault()
    const nick = cleanName(name)
    if (!nick || state === 'saving') return
    setState('saving')
    const ok = await saveScore({ name: nick, pesos, trips })
    setState(ok ? 'idle' : 'failed')
    if (ok) {
      setSaved(nick)
      box.current?.focus({ preventScroll: true })
    }
  }

  return (
    <div ref={box} className="results" role="dialog" aria-labelledby="results-title" tabIndex={-1}>
      <h2 id="results-title">{record ? 'New record!' : 'Shift over'}</h2>
      <p className="results-money">₱{pesos}</p>
      <p>{trips} {trips === 1 ? 'passenger' : 'passengers'} home safe. Your best shift is ₱{best}.</p>

      {pesos > 0 && !saved && (
        <form className="rank-form" onSubmit={save}>
          <label htmlFor="nickname">Nickname for the ranking</label>
          <div>
            <input
              id="nickname"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={12}
              autoComplete="off"
              aria-describedby={isOnline ? 'nickname-note' : undefined}
              required
            />
            <button type="submit" className="key-button is-main" disabled={state === 'saving'}>{state === 'saving' ? 'Saving' : 'Save score'}</button>
          </div>
          {isOnline && <p id="nickname-note" className="rank-note">Everyone can see this, so don’t use your full name.</p>}
          {state === 'failed' && <p className="form-error" role="alert">Your score wasn’t saved. Check your connection and try again.</p>}
        </form>
      )}

      <RankingList key={saved} show={5} name={saved} />

      <div className="dialog-actions">
        <button type="button" className={`key-button ${saved || !pesos ? 'is-main' : ''}`} onClick={onAgain}>Drive again</button>
        <button type="button" className="key-button" onClick={onQuit}>Back to town</button>
      </div>
    </div>
  )
}
