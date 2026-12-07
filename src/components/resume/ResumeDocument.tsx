import type { CSSProperties, ReactNode } from 'react'
import { defaultTemplate, templateLayouts, type ResumeTemplate } from '../../lib/resumeTemplates'
import type { ResumeData } from '../../types/resume'
import './resumeDocument.css'

const dateRange = (start: string, end: string) => [start.trim(), end.trim()].filter(Boolean).join(' – ')

function websiteLink(raw: string) {
  const text = raw.trim()
  if (!text || /[\s\\]/u.test(text)) return undefined
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return undefined
    return url.href
  } catch {
    return undefined
  }
}

function accentForeground(hex: string) {
  const channels = [1, 3, 5].map((index) => {
    const value = Number.parseInt(hex.slice(index, index + 2), 16) / 255
    return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4
  })
  const luminance = .2126 * channels[0] + .7152 * channels[1] + .0722 * channels[2]
  return luminance > .179 ? '#000' : '#fff'
}

function ResumeSection({ title, kind, children }: { title: string; kind: string; children: ReactNode }) {
  return <section className={`cv-section cv-${kind}`}><h2>{title}</h2>{children}</section>
}

function ResumeEntry({ title, organization, dates, description }: { title: string; organization: string; dates: string; description?: string }) {
  return <div className="cv-entry">
    <div className="cv-entry-head">
      <div className="cv-entry-label">{title && <strong>{title}</strong>}{organization && <span>{organization}</span>}</div>
      {dates && <p className="cv-dates">{dates}</p>}
    </div>
    {description && <p className="cv-description">{description}</p>}
  </div>
}

export type ResumeDocumentProps = { data: ResumeData; template?: ResumeTemplate; links?: boolean }

/** Shared text rendering primitives. Profile, entry and skill data are kept
 * separate from the MIT-derived header and column arrangements. */
export default function ResumeDocument({ data, template = data.design.template, links = true }: ResumeDocumentProps) {
  const id = Object.hasOwn(templateLayouts, template) ? template : defaultTemplate
  const layout = templateLayouts[id]
  const { personalInfo, design } = data
  const accent = /^#[0-9a-f]{6}$/i.test(design.accentColor) ? design.accentColor : '#14b8a6'
  const { email, phone, location, website } = personalInfo
  const contacts = [
    { label: email, href: /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email.trim()) ? `mailto:${encodeURIComponent(email.trim()).replace('%40', '@')}` : undefined },
    { label: phone, href: /^\+?[\d ()-]*\d[\d ()-]*$/u.test(phone.trim()) ? `tel:${phone.replace(/[^+\d]/g, '')}` : undefined },
    { label: location },
    { label: website, href: websiteLink(website) },
  ].filter(({ label }) => label.trim())
  const skills = data.skills.filter((skill) => skill.trim())
  const experience = data.experience.filter((item) => [item.role, item.company, item.startDate, item.endDate, item.description].some((value) => value.trim()))
  const education = data.education.filter((item) => [item.degree, item.school, item.startDate, item.endDate].some((value) => value.trim()))
  const hasSidebar = layout.columns !== 'single' && (layout.header === 'sidebar' || skills.length > 0)
  const header = <header className="cv-header">
    <div className="cv-identity">
      <h1>{personalInfo.fullName.trim() || 'Your name'}</h1>
      {personalInfo.jobTitle.trim() && <p className="cv-role">{personalInfo.jobTitle}</p>}
    </div>
    {contacts.length > 0 && <ul className="cv-contact" aria-label="Contact details">{contacts.map(({ label, href }, index) => (
      <li key={index}>{href && links ? <a href={href}>{label}</a> : label}</li>
    ))}</ul>}
  </header>
  const skillSection = skills.length > 0 && <ResumeSection title="Skills" kind="skills"><ul data-presentation={layout.skills}>{skills.map((skill, index) => <li key={index}>{skill}</li>)}</ul></ResumeSection>
  return <article className={`resume-document cv-${id.toLowerCase()}`} data-template={id}
    data-columns={hasSidebar ? layout.columns : 'single'} data-typeface={design.typeface}
    style={{ '--cv-accent': accent, '--cv-on-accent': accentForeground(accent) } as CSSProperties}>
    {layout.header === 'full' && header}
    <div className="cv-content">
      {hasSidebar && <aside className="cv-sidebar" aria-label="Resume sidebar">{layout.header === 'sidebar' && header}{skillSection}</aside>}
      <div className="cv-main">
        {layout.header === 'main' && header}
        {data.summary.trim() && <ResumeSection title="Summary" kind="summary"><p className="cv-description">{data.summary}</p></ResumeSection>}
        {experience.length > 0 && <ResumeSection title="Experience" kind="experience">
          {experience.map((item) => <ResumeEntry key={item.id} title={item.role} organization={item.company} dates={dateRange(item.startDate, item.current ? 'Present' : item.endDate)} description={item.description} />)}
        </ResumeSection>}
        {education.length > 0 && <ResumeSection title="Education" kind="education">
          {education.map((item) => <ResumeEntry key={item.id} title={item.degree} organization={item.school} dates={dateRange(item.startDate, item.endDate)} />)}
        </ResumeSection>}
        {!hasSidebar && skillSection}
      </div>
    </div>
  </article>
}
