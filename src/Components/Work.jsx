import { projects } from '../data/projects'

export default function Work({ onVisit }) {
  return (
    <section id="work" className="work">
      <h2>What’s in the buildings</h2>
      {projects.map((p) => (
        <article key={p.id} id={`project-${p.id}`} className="project" style={{ '--board': p.board, '--on-board': p.ink }}>
          <h3>{p.name}</h3>
          <div className="project-row">
            <div className="project-images">
              {p.images.map((i) => (
                <img key={i.src} src={i.src} alt={i.alt} loading="lazy" />
              ))}
            </div>
            <div className="project-text">
              <p className="project-kind">{p.kind}</p>
              <p>{p.body}</p>
              <ul aria-label="Tools and skills">
                {p.tools.map((t) => <li key={t}>{t}</li>)}
              </ul>
              <button type="button" onClick={() => onVisit(p.id)}>Drive to {p.place}</button>
            </div>
          </div>
        </article>
      ))}
    </section>
  )
}
