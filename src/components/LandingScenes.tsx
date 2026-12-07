import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowRight, Check, ChevronRight, CloudCheck, FileText, ListChecks, Pencil, Plus, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { chooseTemplate, resumeTemplates } from '../lib/templateChoice'
import { resolveTemplate, type ResumeTemplate } from '../lib/resumeTemplates'
import { story } from '../lib/landingScroll'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import LandingPaper from './LandingPaper'
import { sampleResume, templateSample } from '../lib/sampleResume'
import type { ResumeData, Typeface } from '../types/resume'

function Scene({ index, copy, children }: { index: number; copy: string; children: ReactNode }) {
  const [id, title] = story[index]
  return <section id={id} className={`ws-scene ws-${id}`} data-scene={index + 1} data-pin aria-labelledby={`${id}-title`}>
    <div className="ws-stage">
      <h2 id={`${id}-title`} className="ws-scene-title">{title}<em>.</em></h2>
      <div className="ws-caption"><span>0{index + 1} / {title}</span><p>{copy}</p></div>
      {children}
    </div>
  </section>
}

const originalLine = 'Led the design of tools for independent creative teams.'
const revisedLine = 'Built a design system used by four product teams to ship consistent interfaces.'

function Write() {
  const [line, setLine] = useState(revisedLine)
  const [editing, setEditing] = useState(false)
  const experience = [{ ...sampleResume.experience[0], description: line }]
  return <Scene index={0} copy="Work on your summary, experience, education, and skills beside a live page. In the editor, your changes save as you go.">
    <div className="ws-pencil" aria-hidden="true"><Pencil /></div>
    <div className="ws-write-sheet ws-on-paper">
      <div className="ws-write-content">
        <small>Experience</small>
        <div className="ws-write-rule" />
        <div className="ws-write-role"><h3>Senior Product Designer</h3><span>2022 – Present</span></div>
        <p>Northstar Studio · Lagos</p>
        <div className="ws-write-bullet">
          {editing ? <textarea aria-label="Sample experience description" value={line} maxLength={220} onChange={(e) => setLine(e.target.value)} /> :
            <><del aria-hidden="true">{originalLine}</del><p aria-label={line}>{[...line].map((character, i) => <span key={i} aria-hidden="true" style={{ '--f': i / line.length } as CSSProperties}>{character}</span>)}</p></>}
        </div>
        <div className="ws-write-asside">
          <strong><Pencil size={14} /> Sample editor</strong>
          <p>Change the experience line to see the preview update.</p>
          <button className="ws-paper-button" type="button" onClick={() => setEditing(!editing)}>{editing ? 'Done' : 'Edit line'}</button>
          {editing && <button type="button" onClick={() => setLine(revisedLine)}>Reset</button>}
        </div>
        <h3>Product Designer</h3><p>Studio Meridian · 2019 – 2022</p>
        <p>Designed onboarding flows and reusable interface components.</p>
      </div>
      <div className="ws-write-preview" aria-label="Live sample resume"><LandingPaper data={{ ...sampleResume, experience }} /></div>
    </div>
  </Scene>
}

const designTour = ['Ditgar', 'Bronzor', 'Azurill', 'Porygon', 'Smeargle'] as const
const designStops = [.05, .2, .36, .52, .7]

function Design({ step, start }: { step: number; start: string }) {
  const [selection, setSelection] = useState<ResumeTemplate | null>(null)
  const [focusRequest, requestFocus] = useState(0)
  const selector = useRef<HTMLSelectElement>(null)
  const [accentColor, setAccentColor] = useState(sampleResume.design.accentColor)
  const [typeface, setTypeface] = useState<Typeface>('sans')
  const reduced = usePrefersReducedMotion()
  const template = selection ?? designTour[step]
  const resume = (name: ResumeTemplate): ResumeData => ({ ...templateSample, design: { template: name, accentColor, typeface } })
  useEffect(() => {
    if (!focusRequest) return
    const focus = () => selector.current?.focus({ preventScroll: true })
    if (reduced) { focus(); return }
    window.addEventListener('scrollend', focus, { once: true })
    const timer = window.setTimeout(focus, 1000)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('scrollend', focus)
    }
  }, [focusRequest, reduced])
  function seek(progress: number) {
    if (reduced) return
    const scene = document.getElementById('design')
    if (!scene) return
    const bounds = scene.getBoundingClientRect()
    window.scrollTo({ top: window.scrollY + bounds.top + (bounds.height - innerHeight) * progress, behavior: 'smooth' })
  }
  function inspect(name: ResumeTemplate) {
    setSelection(name)
    seek(.7)
    requestFocus((count) => count + 1)
  }
  return <Scene index={1} copy="Explore 18 templates, then make the typeface and accent colour your own. Your resume content stays in place.">
    <div className="ws-design-book" data-manual={selection || undefined} aria-hidden="true">
      {selection ? <LandingPaper data={resume(selection)} /> : designTour.map((name, index) => (
        <div key={name} className="ws-design-layer" style={{ '--layer': index ? `var(--w${index})` : 1 } as CSSProperties}><div><LandingPaper data={resume(name)} /></div></div>
      ))}
      {!selection && <div className="ws-design-wipe" style={{ '--wipe-progress': step ? `var(--w${step})` : 0 } as CSSProperties}><span>No. {String(step + 1).padStart(2, '0')} · {template}</span></div>}
    </div>
    <div className="ws-contact-sheet" role="group" aria-label="All 18 resume templates">
      {resumeTemplates.map((name, index) => <button key={name} type="button" style={{ '--rise': `${30 + (index * 37) % 60}px` } as CSSProperties} onClick={() => inspect(name)}>
        <img src={`/template-previews/${name.toLowerCase()}.webp`} alt="" width={320} height={453} loading="lazy" decoding="async" /><span>{name}</span>
      </button>)}
    </div>
    <div className="ws-design-controls">
      <div className="ws-tab-rail" role="group" aria-label="Featured resume templates">
        {designTour.map((name, index) => <button type="button" key={name} aria-pressed={template === name} onClick={() => {
          setSelection(reduced ? name : null)
          seek(designStops[index])
        }}>{name}</button>)}
      </div>
      <div className="ws-design-settings">
        <label>Template <select ref={selector} id="design-template-select" value={template} onChange={(event) => setSelection(resolveTemplate(event.target.value) ?? null)}>
          {resumeTemplates.map((name) => <option key={name}>{name}</option>)}
        </select></label>
        <label>Accent <input type="color" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} /></label>
        <label>Typeface <select value={typeface} onChange={(e) => setTypeface(e.target.value === 'serif' ? 'serif' : 'sans')}><option value="sans">Sans serif</option><option value="serif">Serif</option></select></label>
        <Link to={start} onClick={() => chooseTemplate(template)}>Use {template} <ChevronRight size={13} /></Link>
        {!reduced && <button type="button" className="ws-browse-templates" onClick={(event) => { event.currentTarget.blur(); seek(.98) }}>All 18 templates <ChevronRight size={13} /></button>}
      </div>
    </div>
  </Scene>
}

const reviewItems = [
  ['Contact details', sampleResume.personalInfo.email], ['Summary', sampleResume.summary],
  ['Experience and education', 'Northstar Studio · School of Design'], ['Skills', sampleResume.skills.join(', ')],
] as const

function Review() {
  const [selected, setSelected] = useState(0)
  const [pointer, setPointer] = useState(false)
  return <Scene index={2} copy="Read through your resume in the live preview before you send it. This example shows how Websy lays out your details.">
    <div className="ws-review-list">
      <small>Sample resume</small><strong>At a glance</strong>
      {reviewItems.map(([label], i) => <button key={label} type="button" aria-pressed={selected === i} onClick={() => { setSelected(i); setPointer(false) }}><Check size={13} />{label}</button>)}
    </div>
    <div className="ws-review-sheet" onPointerMove={(e) => {
      if (e.pointerType !== 'mouse') return
      const rect = e.currentTarget.getBoundingClientRect()
      e.currentTarget.style.setProperty('--lens-x', `${(e.clientX - rect.left) / rect.width * 100}%`)
      e.currentTarget.style.setProperty('--lens-y', `${(e.clientY - rect.top) / rect.height * 100}%`)
      if (!pointer) setPointer(true)
    }} onPointerLeave={() => setPointer(false)} data-pointer={pointer ? '' : undefined}
    style={{ '--lens-step': selected } as CSSProperties}>
      <LandingPaper />
      <div className="ws-review-scan" aria-hidden="true" />
      <div className="ws-review-lens" aria-live="polite"><small>{reviewItems[selected][0]}</small><span>{reviewItems[selected][1]}</span></div>
    </div>
  </Scene>
}

const directions = [
  { title: 'Product Designer', skills: ['Design systems', 'Prototyping', 'Research', 'Accessibility'] },
  { title: 'Design Lead', skills: ['Mentoring', 'Facilitation', 'Design systems', 'Product strategy'] },
]

function Tailor() {
  const [role, setRole] = useState(0)
  const [hidden, setHidden] = useState<string[]>([])
  const { title, skills } = directions[role]
  const chosen = skills.filter((skill) => !hidden.includes(skill))
  return <Scene index={3} copy="Keep a resume for each role. Edit the headline and choose which skills to call out in that version.">
    <svg aria-hidden="true" className="ws-tailor-threads" viewBox="0 0 1000 500" preserveAspectRatio="none">
      {skills.map((skill, index) => <path key={skill} d={`M0 ${140 + index * 28} C420 ${140 + index * 28} 540 ${90 + index * 98} 1000 ${90 + index * 98}`} data-hidden={hidden.includes(skill) ? '' : undefined} pathLength="1" style={{ '--thread': index } as CSSProperties} />)}
    </svg>
    <div className="ws-tailor-card">
      <label>Sample target role<select value={role} onChange={(e) => { setRole(Number(e.target.value)); setHidden([]) }}>
        {directions.map(({ title }, index) => <option key={title} value={index}>{title}</option>)}
      </select></label>
      <p>Choose skills for this version.</p>
      <div className="ws-skill-chips">{skills.map((skill) => <button key={skill} type="button" aria-pressed={!hidden.includes(skill)} onClick={() => setHidden((names) => names.includes(skill) ? names.filter((name) => name !== skill) : [...names, skill])}>{skill}</button>)}</div>
      <div className="ws-tailor-count"><span>Skills included</span><strong>{chosen.length}/{skills.length}</strong></div>
    </div>
    <div className="ws-tailor-sheet"><div aria-hidden="true"><LandingPaper /></div><div aria-label="Tailored resume preview"><LandingPaper data={{ ...sampleResume, personalInfo: { ...sampleResume.personalInfo, jobTitle: title }, skills: chosen }} /></div></div>
  </Scene>
}

const stars = Array.from({ length: 38 }, (_, i) => [((i * 137 + 83) % 977) / 10, ((i * i * 61 + i * 29 + 15) % 995) / 10])

function Save({ start }: { start: string }) {
  return <Scene index={4} copy="Your signed-in editor saves changes automatically. Open the resume again from your workspace and pick up where you left off.">
    <div className="ws-save-sky" aria-hidden="true">{stars.map(([x, y], i) => <i key={i} style={{ left: `${x}%`, top: `${y}%`, '--star-size': `${i % 4 === 0 ? 2 : 1}px` } as CSSProperties} />)}</div>
    <svg className="ws-save-path" viewBox="0 0 900 550" aria-hidden="true"><path pathLength="1" d="M0 400 C220 100 300 580 490 280 S690 120 900 0" /></svg>
    <div className="ws-save-flight" aria-hidden="true"><LandingPaper /></div>
    <div className="ws-save-status">
      <small>Automatic saving</small>
      <p><CloudCheck /> <span>{[...'All changes saved'].map((letter, i) => <span key={i} aria-hidden="true" style={{ '--f': i / 17 } as CSSProperties}>{letter}</span>)}<span className="sr-only">All changes saved</span></span></p>
      <Link className="websy-button" to={start}>Open your workspace <ArrowRight size={16} /></Link>
    </div>
  </Scene>
}

const sections = ['Personal details', 'Summary', 'Experience', 'Education', 'Skills', 'Preview'] as const
const samples = [sampleResume.personalInfo.jobTitle, sampleResume.summary, sampleResume.experience[0].description, 'BA, Visual Communication', sampleResume.skills.join(', ')]

function Prepare({ step }: { step: number }) {
  const [selection, setSelection] = useState<{ step: number; index: number }>()
  const [values, setValues] = useState(samples)
  const active = selection?.step === step ? selection.index : step
  const data: ResumeData = {
    ...sampleResume,
    personalInfo: { ...sampleResume.personalInfo, jobTitle: values[0] },
    summary: values[1],
    experience: [{ ...sampleResume.experience[0], description: values[2] }],
    education: [{ ...sampleResume.education[0], degree: values[3] }],
    skills: values[4].split(',').map((skill) => skill.trim()).filter(Boolean),
  }
  return <Scene index={5} copy="Build your resume in sections. Fill in your details, write about your work and education, then read the page as a whole.">
    <div className="ws-prepare-dial" aria-hidden="true">
      {sections.map((label, index) => <i key={label} style={{ '--i': index } as CSSProperties}>{label}</i>)}
      <div className="ws-dial-hand" /><span>{String(active + 1).padStart(2, '0')} / 06</span>
    </div>
    <div className="ws-folder ws-on-paper">
      <div className="ws-folder-tabs" role="group" aria-label="Sample editor sections">
        {sections.map((name, index) => <button key={name} type="button" aria-pressed={active === index} onClick={() => setSelection({ step, index })}>{name}</button>)}
      </div>
      <div className="ws-folder-stack">
        {sections.map((name, index) => <article key={name} data-active={index === active ? '' : undefined} inert={index !== active} style={{ '--sheet-index': index } as CSSProperties}>
          <small>Sample editor · {String(index + 1).padStart(2, '0')}</small>
          <h3>{name}</h3>
          {index === 5 ? <div className="ws-folder-preview"><LandingPaper data={data} /></div> :
            <label>{['Job title', 'Professional summary', 'Experience description', 'Degree', 'Skills, separated by commas'][index]}
              <textarea maxLength={240} value={values[index]} onChange={(event) => setValues((previous) => previous.map((value, item) => item === index ? event.target.value : value))} />
            </label>}
        </article>)}
      </div>
    </div>
  </Scene>
}

const versions = [
  { name: 'Product Designer', template: 'Ditgar' },
  { name: 'Design Lead', template: 'Azurill' },
  { name: 'Portfolio Resume', template: 'Bronzor' },
] as const

function Remember({ start }: { start: string }) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string>(versions[0].name)
  const filtered = versions.filter(({ name }) => name.toLowerCase().includes(query.toLowerCase()))
  const current = filtered.find(({ name }) => name === selected) ?? filtered[0]
  return <section id="remember" className="ws-remember ws-contained" data-scene="7" aria-labelledby="remember-title">
    <header><div><small>07 / Remember</small><h2 id="remember-title">Remember<em>.</em></h2></div><div><p>One workspace. Every version.</p><span>Keep a resume for each opportunity, then find the version you need by name.</span></div></header>
    <div className="ws-remember-grid">
      <div className="ws-library-card ws-on-paper">
        <small><ListChecks size={15} /> Sample workspace</small><h3>My resumes</h3>
        <label><Search size={16} /><input type="search" aria-label="Search sample resumes" placeholder="Search resumes" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        {filtered.map(({ name, template }) => <button type="button" key={name} aria-pressed={current?.name === name} onClick={() => setSelected(name)}><FileText size={17} /><span>{name}<small>{template}</small></span><ChevronRight size={14} /></button>)}
        {!filtered.length && <p role="status">No sample resumes match your search.</p>}
      </div>
      <div className="ws-remember-preview">
        <div className="ws-remember-board ws-on-paper">
          {current ? <>
            <div><small>Selected resume</small><h3>{current.name}</h3><p>{current.template} template</p></div>
            <LandingPaper data={{ ...sampleResume, personalInfo: { ...sampleResume.personalInfo, jobTitle: current.name }, design: { ...sampleResume.design, template: current.template } }} />
          </> : <p>Search for another resume to see its preview.</p>}
        </div>
        <Link to={start}>Open your resume workspace <ArrowRight size={16} /></Link>
      </div>
    </div>
  </section>
}

const questions = [
  ['What can I put in a Websy resume?', 'Add your contact details, a professional summary, experience, education, and skills. The live preview updates beside your edits.'],
  ['Do I need an account?', 'You can try the sample demos here. Create an account to build, save, and manage your own resumes.'],
  ['Can I switch templates after writing?', 'Yes. All 18 templates display the same content in different layouts. You can also change the typeface and accent colour.'],
  ['Will my changes save automatically?', 'The signed-in editor saves as you work and shows your save status. Edits to landing-page samples stay in the demo.'],
  ['Can I keep a resume for each role?', 'Yes. Give each resume a title, then find it from the dashboard by searching or sorting your saved resumes.'],
] as const

export function LandingEnd({ start }: { start: string }) {
  return <>
    <section id="faq" className="ws-questions ws-contained" data-scene="8" aria-labelledby="faq-title">
      <header><small>Questions</small><h2 id="faq-title">Asked and <em>answered.</em></h2><p>What you need to know before you build your first resume.</p><div className="ws-faq-doodle" aria-hidden="true">?<Pencil size={39} /></div></header>
      <div className="ws-question-list">{questions.map(([question, answer], index) => <details name="ws-faq" key={question}>
        <summary><span className="ws-question-number">{String(index + 1).padStart(2, '0')}<svg viewBox="0 0 42 32" aria-hidden="true"><path pathLength="1" d="M38 15C39 2 8 2 4 13S12 31 28 27 43 13 35 9" /></svg></span><h3>{question}</h3><Plus size={19} data-plus /></summary>
        <div className="ws-answer-wrap"><p className="ws-on-paper" data-note style={{ '--tilt': index % 2 === 0 ? '-.5deg' : '.4deg' } as CSSProperties}>{answer}</p></div>
      </details>)}</div>
    </section>
    <section className="ws-closing ws-contained" data-scene="9" aria-labelledby="closing-title">
      <div className="ws-closing-board" aria-hidden="true">
        <small>Write</small><small>Design</small><small>Preview</small><small>Save</small>
        <span>Your resume</span><span>Alex Morgan · Product Designer</span>
      </div>
      <small>Your turn</small>
      <h2 id="closing-title">Put your experience on <em>one page.</em></h2>
      <p>Start with a template, make it yours, and come back to it from your workspace whenever you need it.</p>
      <Link className="websy-button" to={start}>Build my resume <ArrowRight size={18} /></Link>
    </section>
  </>
}

export default function LandingScenes({ start, design, prepare }: { start: string; design: number; prepare: number }) {
  return <><Write /><Design step={design} start={start} /><Review /><Tailor /><Save start={start} /><Prepare step={prepare} /><Remember start={start} /></>
}
