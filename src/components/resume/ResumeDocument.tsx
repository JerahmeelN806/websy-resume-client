import { Fragment } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { defaultTemplate, templateLayouts, type ResumeTemplate } from '../../lib/resumeTemplates'
import { customKey, sectionLabels, sectionOrder } from '../../lib/resumeSections'
import { extraSectionKeys, type ResumeData, type ResumeItem, type ResumeSectionKey } from '../../types/resume'
import ResumeRichText from './ResumeRichText'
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
    {description && <ResumeRichText text={description} />}
  </div>
}

export type ResumeDocumentProps = { data: ResumeData; template?: ResumeTemplate; links?: boolean; placeholderName?: string }

/** Shared text rendering primitives. Profile, entry and skill data are kept
 * separate from the MIT-derived header and column arrangements. */
export default function ResumeDocument({ data, template = data.design.template, links = true, placeholderName = 'Your name' }: ResumeDocumentProps) {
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
  const hiddenSkills = new Set(data.hiddenSkills)
  const skills = data.skills.filter((skill) => skill.trim() && !hiddenSkills.has(skill))
  const experience = data.experience.filter((item) => !item.hidden && [item.role, item.company, item.startDate, item.endDate, item.description].some((value) => value.trim()))
  const education = data.education.filter((item) => !item.hidden && [item.degree, item.school, item.startDate, item.endDate].some((value) => value.trim()))
  const columns = !design.columns || design.columns === 'template' ? layout.columns : design.columns
  const hidden = new Set(data.hiddenSections)
  const header = <header className="cv-header">
    <div className="cv-identity">
      {(personalInfo.fullName.trim() || placeholderName) && <h1>{personalInfo.fullName.trim() || placeholderName}</h1>}
      {personalInfo.jobTitle.trim() && <p className="cv-role">{personalInfo.jobTitle}</p>}
    </div>
    {contacts.length > 0 && <ul className="cv-contact" aria-label="Contact details">{contacts.map(({ label, href }, index) => (
      <li key={index}>{href && links ? <a href={href}>{label}</a> : label}</li>
    ))}</ul>}
  </header>
  const skillSection = skills.length > 0 && <ResumeSection title="Skills" kind="skills"><ul data-presentation={layout.skills}>{skills.map((skill, index) => <li key={index}>{skill}</li>)}</ul></ResumeSection>
  const sections = new Map<ResumeSectionKey, ReactNode>([
    ['summary', data.summary.trim() && <ResumeSection key="summary" title="Summary" kind="summary"><ResumeRichText text={data.summary} /></ResumeSection>],
    ['experience', experience.length > 0 && <ResumeSection key="experience" title="Experience" kind="experience">
      {experience.map(item => <ResumeEntry key={item.id} title={item.role} organization={item.company} dates={dateRange(item.startDate, item.current ? 'Present' : item.endDate)} description={item.description} />)}
    </ResumeSection>],
    ['education', education.length > 0 && <ResumeSection key="education" title="Education" kind="education">
      {education.map(item => <ResumeEntry key={item.id} title={item.degree} organization={item.school} dates={dateRange(item.startDate, item.endDate)} />)}
    </ResumeSection>],
    ['skills', skillSection],
  ])
  function addSection(key: ResumeSectionKey, title: string, items: ResumeItem[]) {
    const visible = items.filter(item => !item.hidden && [item.title, item.organization, item.date, item.description].some(value => value.trim()))
    if (visible.length) sections.set(key, <ResumeSection title={title} kind="additional">
      {visible.map(item => <ResumeEntry key={item.id} title={item.title} organization={item.organization} dates={item.date} description={item.description} />)}
    </ResumeSection>)
  }
  for (const key of extraSectionKeys) addSection(key, sectionLabels[key], data.extraSections?.[key] ?? [])
  for (const section of data.customSections ?? []) addSection(customKey(section.id), section.title.trim() || 'Custom section', section.items)
  const sidebar = new Set(design.sidebarSections ?? ['skills'] as const)
  const ordered = sectionOrder(data).filter(key => !hidden.has(key) && sections.get(key))
  const hasSidebar = columns !== 'single' && (layout.header === 'sidebar' || ordered.some(key => sidebar.has(key)))
  const styles = {
    '--cv-accent': accent,
    '--cv-on-accent': accentForeground(accent),
    '--cv-custom-margin': design.pageMargin === undefined ? undefined : `${design.pageMargin}mm`,
    '--cv-custom-size': design.fontSize === undefined ? undefined : `${design.fontSize}pt`,
    '--cv-custom-leading': design.lineSpacing,
    '--cv-custom-spacing': design.sectionSpacing === undefined ? undefined : `${design.sectionSpacing}em`,
  } as CSSProperties
  return <article className={`resume-document cv-${id.toLowerCase()}`} data-template={id}
    data-columns={hasSidebar ? columns : 'single'} data-typeface={design.typeface}
    style={styles}>
    {layout.header === 'full' && header}
    <div className="cv-content">
      {hasSidebar && <aside className="cv-sidebar" aria-label="Resume sidebar">
        {layout.header === 'sidebar' && header}
        {ordered.filter(key => sidebar.has(key)).map(key => <Fragment key={key}>{sections.get(key)}</Fragment>)}
      </aside>}
      <div className="cv-main">
        {(layout.header === 'main' || (layout.header === 'sidebar' && !hasSidebar)) && header}
        {ordered.filter(key => !hasSidebar || !sidebar.has(key)).map(key =>
          <Fragment key={key}>{sections.get(key)}</Fragment>)}
      </div>
    </div>
  </article>
}
