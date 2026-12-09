import { AlertCircle, ChevronRight, Eye, EyeOff, LoaderCircle, Moon, Sun } from 'lucide-react'
import { useState, type ComponentProps, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/useAuth'
import { usePublicTheme } from '../lib/publicTheme'
import LandingPaper from './LandingPaper'
import { sampleResume } from '../lib/sampleResume'
import PublicBrand from './PublicBrand'
import './publicDesign.css'

function AuthInput({ label, id, ...props }: ComponentProps<'input'> & { label: string; id: string }) {
  return <label className="wa-field" htmlFor={id}><span>{label}</span><input id={id} name={id} required {...props} /></label>
}

function PasswordInput({ signup }: { signup: boolean }) {
  const [visible, setVisible] = useState(false)
  return <div className="wa-field">
    <label htmlFor="password">Password</label>
    <div className="wa-password">
      <input id="password" name="password" type={visible ? 'text' : 'password'} autoComplete={signup ? 'new-password' : 'current-password'}
        minLength={signup ? 8 : undefined} maxLength={signup ? 100 : undefined} aria-describedby={signup ? 'password-rule' : undefined} required />
      <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>
        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </div>
    {signup && <p id="password-rule">Use at least 8 characters.</p>}
  </div>
}

export default function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const signup = mode === 'signup'
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const auth = useAuth()
  const navigate = useNavigate()
  const { resolved, setTheme } = usePublicTheme()
  const nextTheme = resolved === 'dark' ? 'light' : 'dark'
  const title = signup ? 'Start your resume' : 'Welcome back'

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    const fields = new FormData(event.currentTarget)
    const field = (name: string) => String(fields.get(name) ?? '')
    const name = [field('firstName').trim(), field('lastName').trim()].join(' ')
    if (signup && (!field('firstName').trim() || !field('lastName').trim() || field('username').trim().length < 3 || name.length > 100)) {
      setError('Enter both names and a username of at least 3 characters. Your full name can be up to 100 characters.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      if (signup) await auth.signup(name, field('username').trim(), field('email').trim(), field('password'))
      else await auth.login(field('email').trim(), field('password'))
      navigate('/dashboard')
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : signup ? 'Unable to create your account.' : 'Unable to sign in.')
    } finally {
      setSubmitting(false)
    }
  }

  return <main className="websy-public wa-layout" aria-labelledby="auth-title">
    <section className="wa-main">
      <header className="wa-header">
        <PublicBrand />
        <button className="websy-icon-button" type="button" aria-label={`Switch to ${nextTheme} mode`} onClick={() => setTheme(nextTheme)}>
          {resolved === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </header>
      <div className="wa-content">
        <h1 id="auth-title">{title}</h1>
        <p className="wa-lead">{signup ? 'Start writing and organizing your resumes.' : 'Enter your email and password to continue.'}</p>
        <form className="wa-form" onSubmit={submit} aria-busy={submitting}>
          {signup && <div className="wa-name">
            <AuthInput id="firstName" label="First name" autoComplete="given-name" maxLength={99} />
            <AuthInput id="lastName" label="Last name" autoComplete="family-name" maxLength={99} />
          </div>}
          <AuthInput id="email" label="Email address" type="email" autoComplete="email" />
          {signup && <AuthInput id="username" label="Username" autoComplete="username" minLength={3} maxLength={30} />}
          <PasswordInput signup={signup} />
          {!signup && <Link className="wa-foot" to="/forgot-password">Forgot your password?</Link>}
          {signup && <div className="wa-consent">
            <input id="accept-terms" type="checkbox" name="acceptedTerms" required aria-labelledby="terms-consent" />
            <label id="terms-consent" htmlFor="accept-terms">I agree to the <Link to="/terms">Terms of Service</Link> and <Link to="/privacy">Privacy Policy</Link>.</label>
          </div>}
          {error && <p className="wa-error" role="alert"><AlertCircle size={15} />{error}</p>}
          <button className="websy-button wa-submit" type="submit" disabled={submitting}>
            {submitting && <LoaderCircle size={16} aria-hidden="true" />}
            {signup ? (submitting ? 'Creating account…' : 'Create account') : (submitting ? 'Signing in…' : 'Sign in')}
          </button>
        </form>
        {signup ? <p className="wa-foot">Already have an account? <Link to="/login">Sign in</Link></p> :
          <section className="wa-new"><h2>New here?</h2><Link to="/signup"><span>Create an account<small>Start with any of the three templates.</small></span><ChevronRight size={16} /></Link></section>}
      </div>
    </section>
    <aside className="wa-aside">
      <div className="wa-papers" aria-hidden="true">
        <div><LandingPaper data={{ ...sampleResume, design: { template: 'Bronzor', accentColor: '#263e4b', typeface: 'serif' } }} /></div>
        <div><LandingPaper data={{ ...sampleResume, design: { template: 'Ditgar', accentColor: '#466631', typeface: 'sans' } }} /></div>
      </div>
      <p>Your experience, ready for your next role.</p>
      <small>Write, design, and manage your resumes in one place.</small>
    </aside>
  </main>
}
