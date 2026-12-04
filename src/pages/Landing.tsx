import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useGSAP } from '@gsap/react'
import { ArrowLeft, ArrowRight, Asterisk } from 'lucide-react'
import { gsap, ScrollTrigger } from '../lib/motion'
import { useAuth } from '../context/useAuth'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { chooseTemplate, resumeTemplates } from '../lib/templateChoice'
import type { ResumeData, ResumeTemplate } from '../types/resume'
import { Preview } from './Editor'
import './landing.css'

const stages = [
  ['Create your account', 'Give your resumes a place to live.'],
  ['Add your details', 'Start with a name, a role and a way to reach you.'],
  ['Write your summary', 'Introduce yourself in a few well-chosen lines.'],
  ['Build out your experience', 'Add work, education and the skills you bring.'],
  ['Choose a template', 'Find the layout that fits your story.'],
  ['Preview your resume', 'Review the full document as you make your last edits.'],
] as const
const descriptions = ['A crisp layout with a clear accent.', 'A bold introduction with a full-width header.', 'An editorial layout with an accent sidebar.']
const fragments = [
  [-360, -190, -98], [-230, -275, 115], [-70, -235, 178], [150, -260, 98],
  [325, -175, 153], [350, -52, -145], [395, 55, 112], [300, 192, -115],
  [130, 240, 142], [-80, 235, -98], [-265, 202, 155], [-375, 63, 108],
]
const features = [
  ['Live preview', 'See your edits on the page as you type.'],
  ['Automatic saving', 'Your changes save as you work.'],
  ['Professional templates', 'Use three layouts with the same resume content.'],
  ['Custom typography', 'Choose a serif or sans-serif typeface.'],
  ['Personal accent colours', 'Pick a preset or set your own accent.'],
  ['Resume management', 'Find, sort and manage your saved resumes.'],
] as const

function Paper({ template = 'Ditgar', stage = 5 }: { template?: ResumeTemplate; stage?: number }) {
  const data: ResumeData = {
    personalInfo: { fullName: stage >= 1 ? 'Alex Morgan' : '', jobTitle: stage >= 1 ? 'Product Designer' : '', location: stage >= 1 ? 'Lagos, Nigeria' : '', email: stage >= 1 ? 'alex@example.com' : '', phone: '', website: '' },
    summary: stage >= 2 ? 'Product designer turning complex problems into clear, considerate digital experiences.' : '',
    experience: stage >= 3 ? [{ id: 'work', company: 'Northstar Studio', role: 'Senior Product Designer', startDate: '2022', endDate: '', current: true, description: 'Led the design of tools for independent creative teams.' }] : [],
    education: stage >= 3 ? [{ id: 'school', school: 'School of Design', degree: 'BA, Visual Communication', startDate: '2015', endDate: '2019' }] : [],
    skills: stage >= 3 ? ['Design systems', 'Prototyping', 'Research'] : [],
    design: { template, accentColor: '#806247', typeface: template === 'Bronzor' ? 'serif' : 'sans' },
  }
  return <div className="ws-paper" aria-hidden="true"><Preview data={data} /></div>
}

export default function Landing() {
  const { user } = useAuth()
  const start = user ? '/dashboard' : '/signup'
  const root = useRef<HTMLDivElement>(null)
  const touch = useRef<number | null>(null)
  const [active, setActive] = useState(0)
  const [stage, setStage] = useState(0)
  const reduced = usePrefersReducedMotion()
  const move = (direction: number) => setActive((index) => (index + direction + resumeTemplates.length) % resumeTemplates.length)
  const template = resumeTemplates[active]

  useGSAP(() => {
    if (reduced) return
    gsap.timeline({ defaults: { ease: 'power3.out' } })
      .from('.ws-nav', { y: -12, opacity: 0, duration: .45 })
      .from('.ws-mask > span', { yPercent: 105, duration: .85, stagger: .12 }, '-=.2')
      .from('.ws-intro > *', { y: 14, opacity: 0, stagger: .08, duration: .4 }, '-=.45')
      .from('.ws-orbit .ws-layer', { scale: .78, y: 38, rotationY: -16, opacity: 0, stagger: .1, duration: .8 }, '-=.4')
    const media = gsap.matchMedia()
    media.add({ desktop: '(min-width: 900px)', mobile: '(max-width: 899px)' }, ({ conditions }) => {
      const desktop = conditions?.desktop
      const scene = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: {
        trigger: '.ws-orbit', start: desktop ? 'top 12%' : 'top 65%',
        end: desktop ? '+=95%' : 'bottom 15%', scrub: .25, pin: desktop, pinSpacing: true,
      } })
      scene
        .to('.ws-orbit-circle', { scale: desktop ? 3.4 : 2.45, duration: .26 }, 0)
        .to('.ws-sculpture', { scale: .64, rotationY: 42, yPercent: -3, duration: .31 }, .03)
        .fromTo('.ws-orbit-frame', { opacity: 0, scale: .8 }, { opacity: 1, scale: 1, duration: .13 }, .14)
        .to('.ws-orbit-frame', { opacity: 0, scale: 1.18, duration: .09 }, .33)
        .fromTo('.ws-fragment', { opacity: 0, scale: .35 }, { opacity: 1, scale: 1, duration: .06 }, .32)
        .to('.ws-fragment', {
          x: (index) => fragments[index][0] * (desktop ? 1 : .55),
          y: (index) => fragments[index][1] * (desktop ? 1 : .55),
          rotation: (index) => fragments[index][2],
          opacity: 0, scale: .7, duration: .25, ease: 'power2.out',
        }, .38)
        .to('.ws-sculpture', { rotationY: -34, rotationZ: -7, scale: .7, duration: .28 }, .34)
        .to('.ws-sculpture', { rotationY: 0, rotationZ: 0, scale: 1.22, yPercent: -14, duration: .28, ease: 'power1.inOut' }, .62)
        .to('.ws-sculpture', { yPercent: -34, duration: .1 }, .9)
      if (!desktop) return
      ScrollTrigger.create({ trigger: '.ws-demo-grid', pin: '.ws-demo-visual', start: 'top 12%', end: 'bottom 80%', pinSpacing: false })
      gsap.utils.toArray<HTMLElement>('.ws-step').forEach((item, index) => {
        ScrollTrigger.create({ trigger: item, start: 'top 56%', onEnter: () => setStage(index), onLeaveBack: () => setStage(Math.max(0, index - 1)) })
      })
    })
    gsap.utils.toArray<HTMLElement>('.ws-reveal').forEach((item) => {
      gsap.from(item, { y: 24, opacity: 0, duration: .65, scrollTrigger: { trigger: item, start: 'top 92%', once: true } })
    })
    gsap.from('.ws-night .ws-art', { y: 35, rotate: -8, scrollTrigger: { trigger: '.ws-night', start: 'top bottom', end: 'center center', scrub: true } })
    return () => media.revert()
  }, { scope: root, dependencies: [reduced], revertOnUpdate: true })

  return <div className="ws" ref={root}>
    <header className="ws-nav ws-wrap">
      <Link className="ws-wordmark" to="/"><Asterisk size={25} aria-hidden="true" /> Websy Resume</Link>
      <nav aria-label="Main navigation"><a href="#templates">Templates</a><a href="#process">How it works</a></nav>
      <Link viewTransition={!reduced} to={user ? '/dashboard' : '/login'}>{user ? 'My resumes' : 'Sign in'}</Link>
    </header>
    <main>
      <section className="ws-hero ws-wrap">
        <h1><span className="ws-mask"><span>Your next chapter</span></span><span className="ws-mask"><span>starts <em>here.</em></span></span></h1>
        <div className="ws-intro">
          <p>Build a resume that gives your experience the space it deserves.</p>
          <Link className="ws-cta" to={start} viewTransition={!reduced}
            onPointerMove={(event) => {
              if (reduced || event.pointerType !== 'mouse') return
              const box = event.currentTarget.getBoundingClientRect()
              event.currentTarget.style.setProperty('--pull', `${(event.clientX - box.left - box.width / 2) * .12}px`)
            }}
            onPointerLeave={(event) => event.currentTarget.style.removeProperty('--pull')}
          ><span>Build my resume</span></Link>
        </div>
        <div className="ws-orbit" aria-hidden="true"><div className="ws-orbit-art">
          <div className="ws-orbit-circle" />
          <div className="ws-orbit-frame" />
          <div className="ws-fragments">{fragments.map(([x, y]) => (
            <i className="ws-fragment" key={x} style={{ left: `${50 + x / 24}%`, top: `${50 + y / 15}%` }} />
          ))}</div>
          <div className="ws-layer ws-sculpture"><img src="/websy-paper-sculpture.webp" alt="" width="1024" height="1024" fetchPriority="high" /></div>
        </div></div>
      </section>
      <section id="templates" className="ws-templates">
        <div className="ws-wrap ws-reveal"><p className="ws-kicker">The template collection</p><h2>Find your <em>format.</em></h2></div>
        <div className="ws-carousel" role="group" aria-label="Resume templates" onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
          event.preventDefault()
          move(event.key === 'ArrowLeft' ? -1 : 1)
        }} onTouchStart={(event) => { touch.current = event.touches[0].clientX }} onTouchCancel={() => { touch.current = null }} onTouchEnd={(event) => {
          if (touch.current === null) return
          const distance = event.changedTouches[0].clientX - touch.current
          if (Math.abs(distance) > 45) move(distance > 0 ? -1 : 1)
          touch.current = null
        }}>
          <div className="ws-slides">{resumeTemplates.map((name, index) => (
            <div key={name} className="ws-slide" data-position={(index - active + 3) % 3}><Paper template={name} /></div>
          ))}</div>
          <div className="ws-controls ws-wrap">
            <button type="button" aria-label="Previous template" onClick={() => move(-1)}><ArrowLeft /></button>
            <div className="ws-template-copy" aria-live="polite"><div key={template}><h3>{template}</h3><p>{descriptions[active]}</p></div></div>
            <button type="button" aria-label="Next template" onClick={() => move(1)}><ArrowRight /></button>
          </div>
          <Link className="ws-cta" to={start} viewTransition={!reduced} onClick={() => chooseTemplate(template)}>Use {template}</Link>
        </div>
      </section>
      <section id="process" className="ws-demo ws-wrap">
        <div className="ws-reveal"><p className="ws-kicker">From blank page to finished resume</p><h2>Build it <em>line by line.</em></h2></div>
        <div className="ws-demo-grid">
          <ol className="ws-steps">{stages.map(([title, copy], index) => (
            <li className="ws-step" key={title}>
              <button type="button" aria-current={stage === index ? 'step' : undefined} onClick={() => setStage(index)}>
                <span className="ws-step-number">{String(index + 1).padStart(2, '0')}</span><span>{title}</span>
              </button>
              <div className="ws-step-detail" inert={stage !== index}><div><p>{copy}</p><div className="ws-mobile-sheet"><Paper stage={index} template={index >= 4 ? 'Azurill' : 'Ditgar'} /></div></div></div>
            </li>
          ))}</ol>
          <div className="ws-demo-visual" aria-hidden="true">
            <div className="ws-demo-label"><span>Editor preview</span><span>{stage + 1} / {stages.length}</span></div>
            <div className="ws-progress"><span style={{ transform: `scaleX(${(stage + 1) / stages.length})` }} /></div>
            <div key={stage} className="ws-demo-sheet"><Paper stage={stage} template={stage >= 4 ? 'Azurill' : 'Ditgar'} /></div>
          </div>
        </div>
      </section>
      <section className="ws-features ws-wrap">
        <p className="ws-kicker">Inside the builder</p><h2>Room for <em>the details.</em></h2>
        <div className="ws-feature-grid">{features.map(([title, copy], index) => <article className="ws-reveal" key={title}>
          <div className={`ws-mark ws-mark-${index}`} aria-hidden="true"><i /><i /><i /></div><h3>{title}</h3><p>{copy}</p>
        </article>)}</div>
      </section>
      <section className="ws-night">
        <div className="ws-wrap ws-night-grid"><div className="ws-reveal"><h2>Make your experience impossible to <em>overlook.</em></h2><Link className="ws-cta" to={start} viewTransition={!reduced}>Build my resume</Link></div>
          <div className="ws-art" aria-hidden="true"><Paper template="Bronzor" /></div>
        </div>
      </section>
    </main>
    <footer className="ws-wrap ws-footer"><Link className="ws-wordmark" to="/"><Asterisk size={22} aria-hidden="true" /> Websy Resume</Link><div><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link></div></footer>
  </div>
}
