import { useRef, type CSSProperties } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { useLandingScroll } from '../lib/landingScroll'
import LandingPaper from '../components/LandingPaper'
import LandingHeader from '../components/LandingHeader'
import LandingScenes, { LandingEnd } from '../components/LandingScenes'
import Footer from '../components/Footer'
import '../components/publicDesign.css'
import './landing.css'

export default function Landing() {
  const { user } = useAuth()
  const root = useRef<HTMLDivElement>(null)
  const reduced = usePrefersReducedMotion()
  const { current, design, prepare } = useLandingScroll(root, reduced)
  const start = user ? '/dashboard' : '/signup'

  return <div className="ws websy-public" ref={root}>
    <div className="ws-atmosphere" aria-hidden="true"><div /></div>
    <a className="ws-skip" href="#main">Skip to content</a>
    <LandingHeader current={current} reduced={reduced} signedIn={Boolean(user)} />
    <main id="main">
      <section id="top" className="ws-assembly" data-scene="0" data-pin aria-labelledby="ws-title">
        <div className="ws-assembly-stage">
          <div className="ws-guides" aria-hidden="true"><i /><i /><i /><i /><i /></div>
          <div className="ws-shards" aria-hidden="true">
            {['Design systems', 'Lagos', 'Senior Designer', 'Research', 'Visual Communication', 'Prototyping', 'Northstar Studio', 'Education'].map((label, index) => (
              <span key={label} style={{ '--x': `${[-32, 32, -27, 28, -14, 13, -33, 35][index]}vw`, '--y': `${[-27, -24, 27, 25, -32, 32, 12, -9][index]}vh`, '--r': `${[-12, 8, -6, 14, 4, -7, 9, -11][index]}deg` } as CSSProperties}>{label}</span>
            ))}
          </div>
          <h1 id="ws-title"><span>All your experience,</span> <em>on one page.</em></h1>
          <div className="ws-assembly-paper" aria-hidden="true"><LandingPaper /></div>
          <div className="ws-assembly-right" aria-hidden="true">Ready for your <em>next role.</em></div>
          <div className="ws-assembly-actions">
            <p>Write beside a live preview, choose a template, and keep each version in your resume workspace.</p>
            <Link className="websy-button" to={start} viewTransition={!reduced}>Build my resume <ArrowRight size={17} /></Link>
          </div>
        </div>
      </section>
      <LandingScenes start={start} design={design} prepare={prepare} />
      <LandingEnd start={start} />
    </main>
    <Footer signedIn={Boolean(user)} />
  </div>
}
