import { Link } from 'react-router-dom'
import { Lightbulb } from 'lucide-react'
import { usePublicTheme } from '../lib/publicTheme'
import PublicBrand from './PublicBrand'
import LandingPaper from './LandingPaper'
import deskArt from '../assets/footer-desk.png'

const spots = [
  ['save', '05', 'Save'], ['prepare', '06', 'Prepare'], ['remember', '07', 'Remember'],
  ['write', '01', 'Write'], ['review', '03', 'Review'],
] as const

export default function Footer({ signedIn }: { signedIn: boolean }) {
  const { theme, resolved, setTheme } = usePublicTheme()
  const next = resolved === 'dark' ? 'light' : 'dark'
  return <footer className="ws-footer" data-scene="10">
    <div className="ws-footer-grid ws-contained">
      <div className="ws-footer-brand"><PublicBrand homeAnchor iconOnly /><p>All your experience.<br /><em>One page.</em><br />Ready for your next role.</p></div>
      <div className="ws-footer-columns">
        <nav aria-labelledby="footer-product"><h2 id="footer-product">Product</h2><a href="#write">Editor</a><a href="#design">Templates</a><a href="#remember">My resumes demo</a></nav>
        <nav aria-labelledby="footer-resources"><h2 id="footer-resources">Resources</h2><a href="#faq">FAQ</a><a href="/THIRD-PARTY-LICENSES.txt">Third-party notices</a></nav>
        <nav aria-labelledby="footer-account"><h2 id="footer-account">Account</h2><Link to={signedIn ? '/dashboard' : '/signup'}>{signedIn ? 'My resumes' : 'Create an account'}</Link>{!signedIn && <Link to="/login">Sign in</Link>}</nav>
        <nav aria-labelledby="footer-legal"><h2 id="footer-legal">Legal</h2><Link to="/privacy">Privacy</Link><Link to="/terms">Terms</Link></nav>
      </div>
    </div>
    <div className="ws-footer-meta ws-contained"><span>Websy Resume</span>
      <label>Appearance <select value={theme} onChange={(event) => {
        const value = event.target.value
        setTheme(value === 'light' || value === 'dark' ? value : 'system')
      }}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
    </div>
    <div className="ws-footer-desk" aria-label="Illustrated workspace shortcuts">
      <img className="ws-desk-art" src={deskArt} alt="" width={2172} height={724} decoding="async" loading="lazy" />
      <div className="ws-desk-glow" aria-hidden="true" />
      <div className="ws-desk-window" aria-hidden="true" />
      <div className="ws-desk-paper" aria-hidden="true"><LandingPaper /></div>
      <div className="ws-desk-notebook" aria-hidden="true" />
      <div className="ws-desk-calendar" aria-hidden="true" />
      {spots.map(([id, number, label]) => <a className={`ws-desk-hotspot ws-desk-${id}`} key={id} href={`#${id}`} aria-label={label}><span aria-hidden="true">{number} <strong>{label}</strong></span></a>)}
      <button type="button" className="ws-desk-lamp" onClick={() => setTheme(next)} aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`}><Lightbulb size={24} /></button>
    </div>
  </footer>
}
