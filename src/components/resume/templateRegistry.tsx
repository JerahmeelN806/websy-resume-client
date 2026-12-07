import type { ComponentType } from 'react'
import { resumeTemplates, templateLayouts, type ResumeTemplate } from '../../lib/resumeTemplates'
import type { ResumeData } from '../../types/resume'
import ResumeDocument from './ResumeDocument'

type Template = {
  id: ResumeTemplate
  name: string
  description: string
  customization: { accentColor: true; typefaces: readonly ['sans', 'serif'] }
  layout: (typeof templateLayouts)[ResumeTemplate]
  Render: ComponentType<{ data: ResumeData }>
  Preview: ComponentType<{ data: ResumeData }>
}

// Every entry shares the same DOM renderer; the template ID selects its
// structural configuration and its own CSS treatment.
export const resumeTemplateRegistry = Object.fromEntries(resumeTemplates.map((id) => {
  const layout = templateLayouts[id]
  const Render = ({ data }: { data: ResumeData }) => <ResumeDocument data={data} template={id} />
  const Preview = ({ data }: { data: ResumeData }) => <div className="ws-paper"><ResumeDocument data={data} template={id} links={false} /></div>
  const entry: Template = { id, name: id, description: layout.description, customization: { accentColor: true, typefaces: ['sans', 'serif'] }, layout, Render, Preview }
  return [id, entry]
})) as Record<ResumeTemplate, Template>
