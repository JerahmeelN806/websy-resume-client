import type { ResumeTemplate } from '../lib/resumeTemplates'
export type { ResumeTemplate } from '../lib/resumeTemplates'
export type Typeface = 'sans' | 'serif'
export type PersonalInfo = { fullName: string; jobTitle: string; email: string; phone: string; location: string; website: string }
export type ResumeExperience = { id: string; company: string; role: string; startDate: string; endDate: string; current: boolean; description: string; hidden?: boolean }
export type ResumeEducation = { id: string; school: string; degree: string; startDate: string; endDate: string; hidden?: boolean }
export const coreSectionKeys = ['summary', 'experience', 'education', 'skills'] as const
export const extraSectionKeys = ['projects', 'certifications', 'languages', 'awards', 'publications', 'interests', 'volunteering', 'references'] as const
export type CoreSection = typeof coreSectionKeys[number]
export type ExtraSection = typeof extraSectionKeys[number]
export type ResumeSectionKey = CoreSection | ExtraSection | `custom:${string}`
export type ResumeItem = { id: string; title: string; organization: string; date: string; description: string; hidden?: boolean }
export type CustomResumeSection = { id: string; title: string; items: ResumeItem[] }
export type ResumeDesign = {
  template: ResumeTemplate
  accentColor: string
  typeface: Typeface
  paperSize?: 'A4' | 'Letter'
  fontSize?: number
  lineSpacing?: number
  pageMargin?: number
  sectionSpacing?: number
  columns?: 'template' | 'single' | 'left' | 'right'
  sidebarSections?: ResumeSectionKey[]
}
export type ResumeData = {
  personalInfo: PersonalInfo
  summary: string
  experience: ResumeExperience[]
  education: ResumeEducation[]
  skills: string[]
  hiddenSkills?: string[]
  design: ResumeDesign
  extraSections?: Partial<Record<ExtraSection, ResumeItem[]>>
  customSections?: CustomResumeSection[]
  sectionOrder?: ResumeSectionKey[]
  hiddenSections?: ResumeSectionKey[]
}
export type Resume = { id: string; title: string; template: string; data: ResumeData; createdAt: string; updatedAt: string }
export type AccountPreferences = { theme: 'light' | 'dark' | 'system'; defaultTemplate: ResumeTemplate; paperSize: 'A4' | 'Letter'; allowPublicSharing: boolean }
export type User = {
  id: string; name: string; username: string | null; email: string; createdAt: string
  emailVerifiedAt?: string | null
  preferences?: Partial<AccountPreferences>
}
