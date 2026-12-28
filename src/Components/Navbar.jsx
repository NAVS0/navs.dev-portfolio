export const RESUME = 'https://drive.google.com/file/d/1IxghXy9v9Z-bcnPgo6sl7EnWp16vhpru/view?usp=sharing'

export default function Navbar() {
  return (
    <header className="nav">
      <a className="nav-mark" href="#home">Navs</a>
      <nav aria-label="Main">
        <a href="#work">Work</a>
        <a href="#about">About</a>
        <a href="#contact">Contact</a>
        <a href={RESUME} target="_blank" rel="noopener noreferrer">Resume</a>
      </nav>
    </header>
  )
}
