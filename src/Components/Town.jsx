import { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { projects } from '../data/projects'
import DialogBox from './DialogBox'
import Pasada from './Pasada'
import { RankingPanel } from './Ranking'
import { unlockSound } from './sounds'
import poster from '../assets/town.webp'

const byId = Object.fromEntries(projects.map((p) => [p.id, p]))

// The town follows the real time in Tigaon.
function manilaTime() {
  const now = new Date()
  const hour = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Manila' }).format(now))
  const label = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' }).format(now)
  return { label, night: hour < 6 || hour >= 18 }
}

const KEYS = {
  KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
}

export default function Town({ ref }) {
  const hero = useRef(null)
  const canvas = useRef(null)
  const town = useRef(null)
  const modeRef = useRef('map')
  const nearRef = useRef(null)
  const game = useRef(null)
  const inGame = useRef(false)
  const [time] = useState(manilaTime)
  const [night, setNight] = useState(time.night)
  const [status, setStatus] = useState('loading') // loading | ready | off
  const [mode, setMode] = useState('map')
  const [near, setNear] = useState(null)
  const [heading, setHeading] = useState(null)
  const [playing, setPlaying] = useState(false)
  const [sound, setSound] = useState(true)
  const [ranking, setRanking] = useState(false)

  useEffect(() => {
    let alive = true
    let api
    let watcher
    let visible = true
    const sync = () => (visible && !document.hidden ? api?.play() : api?.pause())
    import('../world/createTown')
      .then(({ createTown }) =>
        createTown(canvas.current, {
          projects,
          night: time.night,
          still: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          onArrive: (id) => {
            nearRef.current = id
            setNear(id)
            if (id) setHeading(null)
          },
          onMode: (m) => {
            modeRef.current = m
            setMode(m)
          },
          onTick: (state, g) => game.current?.tick(state, g),
          onGame: (g) => {
            inGame.current = g.phase !== 'off'
            setPlaying(inGame.current)
            game.current?.event(g)
          },
        }),
      )
      .then((t) => {
        if (!alive) return t.dispose()
        api = t
        town.current = t
        if (import.meta.env.DEV) window.__town = t
        // Stop drawing when the town is off screen, to save battery.
        watcher = new IntersectionObserver(([e]) => {
          visible = e.isIntersecting
          sync()
        })
        watcher.observe(hero.current)
        document.addEventListener('visibilitychange', sync)
        setStatus('ready')
      })
      .catch(() => alive && setStatus('off'))
    return () => {
      alive = false
      watcher?.disconnect()
      document.removeEventListener('visibilitychange', sync)
      api?.dispose()
      town.current = null
    }
  }, [time.night])

  useEffect(() => {
    town.current?.setNight(night)
  }, [night, status])

  // W A S D always drives while the town is on screen. The arrow keys only do
  // so after driving has started, so they still scroll the page before that.
  useEffect(() => {
    const held = new Set()
    const push = () => {
      let x = 0
      let z = 0
      for (const k of held) {
        x += KEYS[k][0]
        z += KEYS[k][1]
      }
      town.current?.setKeys(Math.sign(x), Math.sign(z))
    }
    const down = (e) => {
      if (e.code === 'Escape' && modeRef.current === 'drive') return town.current?.showMap()
      if (e.code === 'Space' && inGame.current && !/BUTTON|INPUT/.test(e.target.tagName)) {
        e.preventDefault()
        return town.current?.setBoost(true)
      }
      if (e.code === 'KeyE' && nearRef.current && !e.ctrlKey && !e.metaKey && !/INPUT|TEXTAREA/.test(e.target.tagName) && window.scrollY < window.innerHeight / 2) {
        window.location.hash = `project-${nearRef.current}`
        return
      }
      if (e.target.closest?.('dialog')) return
      if (!KEYS[e.code] || e.ctrlKey || e.metaKey || e.altKey) return
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return
      const box = hero.current.getBoundingClientRect()
      if (box.bottom < window.innerHeight * 0.5) return
      if (e.code.startsWith('Arrow')) {
        if (modeRef.current !== 'drive') return
        e.preventDefault()
      }
      held.add(e.code)
      setHeading(null)
      push()
    }
    const up = (e) => {
      if (e.code === 'Space') town.current?.setBoost(false)
      if (held.delete(e.code)) push()
    }
    const clear = () => {
      town.current?.setBoost(false)
      if (held.size) {
        held.clear()
        push()
      }
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
    }
  }, [])

  const visit = useCallback((id) => {
    if (!town.current) {
      document.getElementById(`project-${id}`)?.scrollIntoView()
      return
    }
    setHeading(id)
    town.current.goTo(id)
  }, [])

  const startGame = () => {
    unlockSound()
    setRanking(false)
    setHeading(null)
    hero.current.focus({ preventScroll: true })
    // Draw the game's screen first, so it hears the first event.
    flushSync(() => setPlaying(true))
    town.current.startGame()
  }

  useImperativeHandle(ref, () => ({
    visit(id) {
      hero.current.scrollIntoView()
      visit(id)
    },
  }), [visit])

  const here = near && byId[near]
  const driving = mode === 'drive'

  return (
    <section
      id="home"
      ref={hero}
      tabIndex={-1}
      className={`town ${night ? 'is-night' : ''} ${driving ? 'is-driving' : ''} ${playing ? 'is-playing' : ''} is-${status}`}
      aria-label="Rogel’s town"
    >
      <img className="town-poster" src={poster} alt="" />
      <canvas
        ref={canvas}
        className="town-canvas"
        role="img"
        aria-label="A small 3D town under Mt. Isarog, with a red tricycle on the road and a building for each project"
        onClick={(e) => {
          const id = !playing && town.current?.signAt(e.clientX, e.clientY)
          if (id) visit(id)
        }}
        onPointerMove={(e) => {
          e.currentTarget.style.cursor = !playing && town.current?.signAt(e.clientX, e.clientY) ? 'pointer' : ''
        }}
      />

      <div className="town-intro" inert={driving}>
        <h1>Rogel Navarro</h1>
        <p>I build websites, apps and games in Tigaon, Camarines Sur. This is my town, and every sign in it is a project of mine.</p>
        {status === 'ready' && (
          <div className="intro-actions">
            <button type="button" className="key-button is-main play-button" onClick={startGame}>Play Pasada</button>
            <button type="button" className="key-button" onClick={() => setRanking(true)}>Ranking</button>
          </div>
        )}
      </div>

      {playing ? (
        <Pasada
          ref={game}
          getTown={() => town.current}
          onAgain={startGame}
          onQuit={() => town.current.showMap()}
          sound={sound}
          onSound={() => setSound((v) => !v)}
        />
      ) : (
        <>
          <div className="town-tools">
            {status === 'ready' && (
              <button type="button" className="key-button" onClick={() => setNight((n) => !n)}>{night ? 'Turn on the sun' : 'Make it night'}</button>
            )}
            {driving && <button type="button" className="key-button is-main" onClick={startGame}>Play Pasada</button>}
            {driving && !here && <button type="button" className="key-button" onClick={() => town.current.showMap()}>See the whole town <kbd>Esc</kbd></button>}
          </div>

          <div className="town-bottom">
            <div aria-live="polite">
              {here && <DialogBox key={here.id} project={here} onClose={() => town.current.showMap()} />}
            </div>
            <div className="town-dock">
              <p>
                {status === 'off' ? 'Pick a project' : 'Pick a stop'}
                {status !== 'off' && <span className="for-keys">or drive with <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span>}
                <span className="town-time">{time.label} in Tigaon</span>
              </p>
              <ul>
                {projects.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      style={{ '--board': p.board, '--on-board': p.ink }}
                      aria-pressed={near === p.id || heading === p.id}
                      onClick={() => visit(p.id)}
                    >
                      {p.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}

      {ranking && <RankingPanel onClose={() => setRanking(false)} onPlay={startGame} />}
    </section>
  )
}
