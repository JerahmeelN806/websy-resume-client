import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { story } from '../lib/landingScroll'
import { usePublicTheme } from '../lib/publicTheme'
import PublicBrand from './PublicBrand'

export default function LandingHeader({ current, reduced, signedIn }: { current: string; reduced: boolean; signedIn: boolean }) {
  const { resolved, setTheme } = usePublicTheme()
  const [pulling, setPulling] = useState(false)
  const [pulled, setPulled] = useState(false)
  const timer = useRef(0)
  const next = resolved === 'dark' ? 'light' : 'dark'
  useEffect(() => () => clearTimeout(timer.current), [])

  function visit(event: MouseEvent<HTMLAnchorElement>, target: string) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const section = document.getElementById(target)
    if (!section) return
    event.preventDefault()
    const currentIndex = story.findIndex(([id]) => id === current)
    const targetIndex = story.findIndex(([id]) => id === target)
    history.replaceState(history.state, '', `#${target}`)
    const offset = reduced ? 0 : section.hasAttribute('data-pin') ? (section.offsetHeight - innerHeight) * .04 : 0
    window.scrollTo({ top: window.scrollY + section.getBoundingClientRect().top + offset, behavior: !reduced && Math.abs(currentIndex - targetIndex) <= 1 ? 'smooth' : 'instant' })
  }

  function pull() {
    clearTimeout(timer.current)
    setPulled(true)
    if (reduced) { setTheme(next); return }
    setPulling(true)
    timer.current = window.setTimeout(() => { setPulling(false); setTheme(next) }, 170)
  }

  return <header className="ws-header">
    <PublicBrand homeAnchor iconOnly />
    <nav aria-label="Story">
      {story.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={id === current ? 'step' : undefined} onClick={(event) => visit(event, id)}>{label}</a>)}
    </nav>
    <div className="ws-nav-actions">
      <Link to={signedIn ? '/dashboard' : '/login'} viewTransition={!reduced}>{signedIn ? 'My resumes' : 'Sign in'}</Link>
      <Link className="websy-button" to={signedIn ? '/dashboard' : '/signup'} viewTransition={!reduced}>Build my resume</Link>
    </div>
    <button type="button" className="ws-cord" aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`} onClick={pull}
      data-pulling={pulling ? '' : undefined} data-pulled={pulled ? '' : undefined}>
      <span aria-hidden="true" />
      <svg aria-hidden="true" width="30" height="40" viewBox="0 0 30 40">
        <circle cx="15" cy="22" r="16" />
        <rect x="11.5" y="2" width="7" height="6" rx="1.2" fill="currentColor" opacity=".75" />
        <path className="ws-bulb" d="M11.5 8C11.5 12 5 15 5 22a10 10 0 0 0 20 0C25 15 18.5 12 18.5 8Z" stroke="currentColor" strokeWidth="1.3" />
        <path d="M12.5 10v6m5-6v6m-5 0c0 3 1 4 1.25 5c.25-1 .5-2 1.25-2c.75 0 1 1 1.25 2c.25-1 1.25-2 1.25-5" fill="none" stroke="currentColor" strokeWidth="1" opacity=".65" />
      </svg>
    </button>
  </header>
}
