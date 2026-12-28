import { useEffect, useState } from 'react'

// Types the text out like a game. The full text is always there for screen
// readers, and the box keeps its final size while the words appear.
function Typed({ text }) {
  const [n, setN] = useState(() => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? text.length : 0))
  const done = n >= text.length
  useEffect(() => {
    if (done) return
    const id = setInterval(() => setN((v) => v + 1), 22)
    return () => clearInterval(id)
  }, [done])
  return (
    <p>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{text.slice(0, n)}<span className="untyped">{text.slice(n)}</span></span>
    </p>
  )
}

export default function DialogBox({ project, onClose }) {
  return (
    <article className="dialog" style={{ '--board': project.board, '--on-board': project.ink }}>
      <h2>{project.name}</h2>
      <img src={project.images[0].src} alt="" />
      <div className="dialog-text">
        <Typed text={project.short} />
        <div className="dialog-actions">
          <a className="key-button is-main" href={`#project-${project.id}`}>Read more <kbd>E</kbd></a>
          <button type="button" className="key-button" onClick={onClose}>Back to town <kbd>Esc</kbd></button>
        </div>
      </div>
    </article>
  )
}
