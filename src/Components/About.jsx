import rogel from '../assets/rogel.webp'

const skills = [
  ['Websites and apps', 'React, JavaScript, HTML and CSS, Node.js'],
  ['Data', 'PostgreSQL, Supabase, MySQL'],
  ['Games', 'Unity, C#'],
  ['Design', 'UI design, logos, print and merchandise'],
]

export default function About() {
  return (
    <section id="about" className="about">
      <img src={rogel} alt="Rogel Navarro in a black suit, smiling in a school corridor" loading="lazy" />
      <div>
        <h2>The one driving</h2>
        <p>I’m Rogel T. Navarro Jr., a web developer from Tigaon. I’m taking my master’s in information technology at Partido State University, and I build for clients alongside it.</p>
        <p>Most of what I make starts close to home: a disease checker for local crops, booking for a university laboratory, a website for my town. I like work where I can meet the people who will use it.</p>
        <dl>
          {skills.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
