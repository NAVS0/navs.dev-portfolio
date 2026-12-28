import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import { projects } from '../data/projects'
import { play } from './sounds'

// What passengers call each stop: “Manong, sa plaza po!”
const call = { farm: 'farm', lab: 'lab', campus: 'campus', plaza: 'plaza', terminal: 'terminal', store: 'sari-sari store' }
const place = Object.fromEntries(projects.map((p) => [p.id, p.place]))
const BEST = 'pasada-best'

// Dots on the small map, in the same coordinates as the 3D town.
const dots = { lab: [-19, -16], campus: [0, -19], plaza: [19, -16], farm: [34, 0], store: [0, 19], terminal: [-34, 0] }

const readBest = () => {
  try {
    return Number(localStorage.getItem(BEST)) || 0
  } catch {
    return 0
  }
}

function Stick({ onMove }) {
  const base = useRef(null)
  const knob = useRef(null)
  const move = (e) => {
    const r = base.current.getBoundingClientRect()
    let x = (e.clientX - r.left - r.width / 2) / (r.width / 2)
    let y = (e.clientY - r.top - r.height / 2) / (r.height / 2)
    const d = Math.hypot(x, y)
    if (d > 1) {
      x /= d
      y /= d
    }
    knob.current.style.translate = `${x * 34}px ${y * 34}px`
    onMove(d < 0.2 ? 0 : x, d < 0.2 ? 0 : y)
  }
  const end = () => {
    knob.current.style.translate = ''
    onMove(0, 0)
  }
  return (
    <div
      ref={base}
      className="stick"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        move(e)
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && move(e)}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <span ref={knob} />
    </div>
  )
}

// The game's screen: time, money, passenger, small map and results. The rules
// live in world/createTown.js. The town sends `event` when something happens
// and `tick` on every frame.
export default function Pasada({ ref, getTown, onAgain, onQuit, sound, onSound }) {
  const [game, setGame] = useState({ phase: 'count', count: 3, pesos: 0, trips: 0, carrying: false, stop: null })
  const [pops, setPops] = useState([])
  const [best, setBest] = useState(readBest)
  const [record, setRecord] = useState(false)
  const time = useRef(null)
  const bar = useRef(null)
  const me = useRef(null)
  const again = useRef(null)
  const soundOn = useRef(sound)
  const popId = useRef(0)

  useEffect(() => {
    soundOn.current = sound
  }, [sound])

  useImperativeHandle(ref, () => ({
    tick(state, g) {
      if (!time.current) return
      time.current.textContent = Math.ceil(g.time)
      time.current.parentElement.classList.toggle('is-low', g.time < 10)
      bar.current.style.transform = `scaleX(${g.energy})`
      me.current.setAttribute('transform', `translate(${state.x} ${state.z}) rotate(${180 - (state.heading * 180) / Math.PI})`)
    },
    event(g) {
      setGame(g)
      if (soundOn.current) play(g.event)
      if (g.event === 'count' && g.count === 3) setRecord(false)
      if (g.gain) {
        const id = ++popId.current
        const text = g.event === 'drop' ? `+₱${g.gain}  +${g.extra}s` : `+₱${g.gain}`
        setPops((p) => [...p.slice(-3), { id, text, big: g.event === 'drop' }])
        setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 1100)
      }
      if (g.event === 'over') {
        const old = readBest()
        if (g.pesos > old) {
          setRecord(true)
          setBest(g.pesos)
          try {
            localStorage.setItem(BEST, g.pesos)
          } catch { /* Private mode: the record lasts until the page closes. */ }
        }
      }
    },
  }), [])

  useEffect(() => {
    if (game.phase === 'over') again.current?.focus({ preventScroll: true })
  }, [game.phase])

  const boost = (on) => () => getTown()?.setBoost(on)

  return (
    <div className="pasada">
      <div className="hud-top">
        <p className="hud-chip hud-time"><span className="sr-only">Seconds left</span><b ref={time}>40</b></p>
        <p className="hud-chip"><span>Earned</span><b>₱{game.pesos}</b></p>
        <p className="hud-chip"><span>Trips</span><b>{game.trips}</b></p>
      </div>

      <div className="hud-tools">
        <button type="button" className="key-button" aria-pressed={sound} onClick={onSound}>{sound ? 'Sound on' : 'Sound off'}</button>
        <button type="button" className="key-button" onClick={onQuit}>Quit <kbd>Esc</kbd></button>
      </div>

      <div className="pops" aria-hidden="true">
        {pops.map((p) => <span key={p.id} className={p.big ? 'is-big' : ''}>{p.text}</span>)}
      </div>

      {game.phase === 'count' && (
        <div className="hud-count">
          <b key={game.count}>{game.count}</b>
          <p>Pick up passengers in the yellow ring and drop them in the green one. Faster trips earn bigger tips.</p>
        </div>
      )}

      {game.phase === 'play' && game.stop && (
        <p className={`hud-call ${game.carrying ? 'is-carrying' : ''}`} aria-live="polite" key={`${game.stop}${game.carrying}`}>
          {game.carrying ? <>“Manong, sa <b>{call[game.stop]}</b> po!”</> : <>Passenger waiting at <b>{place[game.stop]}</b></>}
        </p>
      )}

      <svg className="hud-map" viewBox="-44 -29 88 58" aria-hidden="true">
        <ellipse rx="34" ry="19" />
        {Object.entries(dots).map(([id, [x, y]]) => (
          <circle key={id} cx={x} cy={y} r={id === game.stop ? 5 : 2.6} className={id === game.stop ? (game.carrying ? 'is-drop' : 'is-pick') : ''} />
        ))}
        <path ref={me} d="M0-5 4 4 0 2-4 4z" />
      </svg>

      <div className="hud-boost"><span>Boost <kbd>Space</kbd></span><i><i ref={bar} /></i></div>

      <Stick onMove={(x, z) => getTown()?.setKeys(x, z)} />
      <button type="button" className="boost-pad" onPointerDown={boost(true)} onPointerUp={boost(false)} onPointerCancel={boost(false)} onPointerLeave={boost(false)}>Boost</button>

      {game.phase === 'over' && (
        <div className="results" role="dialog" aria-labelledby="results-title">
          <h2 id="results-title">{record ? 'New record!' : 'Shift over'}</h2>
          <p className="results-money">₱{game.pesos}</p>
          <p>{game.trips} {game.trips === 1 ? 'passenger' : 'passengers'} home safe. Your best shift is ₱{best}.</p>
          <div className="dialog-actions">
            <button ref={again} type="button" className="key-button is-main" onClick={onAgain}>Drive again</button>
            <button type="button" className="key-button" onClick={onQuit}>Back to town</button>
          </div>
        </div>
      )}
    </div>
  )
}
