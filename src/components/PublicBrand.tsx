import { Asterisk } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function PublicBrand({ homeAnchor = false, iconOnly = false }: { homeAnchor?: boolean; iconOnly?: boolean }) {
  const content = <><Asterisk size={30} strokeWidth={2.4} aria-hidden="true" /><span className={iconOnly ? 'sr-only' : undefined}>Websy Resume</span></>
  return homeAnchor
    ? <a className="websy-brand" href="#top">{content}</a>
    : <Link className="websy-brand" to="/" aria-label="Websy Resume">{content}</Link>
}
