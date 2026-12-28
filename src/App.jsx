import { useRef } from 'react'
import Navbar from './Components/Navbar'
import Town from './Components/Town'
import Work from './Components/Work'
import About from './Components/About'
import Contact from './Components/Contact'
import Footer from './Components/Footer'

export default function App() {
  const town = useRef(null)
  return (
    <>
      <Navbar />
      <main>
        <Town ref={town} />
        <Work onVisit={(id) => town.current.visit(id)} />
        <About />
        <Contact />
      </main>
      <Footer />
    </>
  )
}
