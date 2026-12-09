import { Link } from 'react-router-dom'
import PublicBrand from '../components/PublicBrand'
import { usePublicTheme } from '../lib/publicTheme'
import './legal.css'

export default function Legal({ kind }: { kind: 'privacy' | 'terms' }) {
  usePublicTheme()
  const isPrivacy = kind === 'privacy'
  const title = isPrivacy ? 'Privacy' : 'Terms of use'
  const content = isPrivacy
    ? [
      'Websy Resume stores the account and career information you provide so you can create resumes, cover letters, and application records.',
      'Resumes are private until you enable a public link. Anyone with the link can view the visible sections and the contact details you choose to share. You can revoke it in the sharing settings.',
      'Imported documents are processed in your browser. The reviewed resume is saved to your account when you submit it. If you use the optional writing assistant, the text you approve is sent to the provider named in the consent prompt.',
      'Hosting providers process information needed to run the app. Account settings let you export your data or delete the account.',
    ]
    : ['Websy Resume is a portfolio project provided for demonstration and personal resume-building use.', 'You are responsible for the information you add and for reviewing every exported resume before using it. The service may change or be unavailable while the project is being developed.', 'Do not use the service in a way that harms others or attempts to access accounts or data that are not yours.']

  return <main className="websy-public ws-legal"><div><PublicBrand />
    <h1>{title}</h1>
    <section aria-label={title}>{content.map(paragraph => <p key={paragraph}>{paragraph}</p>)}</section>
    <Link to="/" className="wd-control">Return home</Link>
  </div></main>
}
