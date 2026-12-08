import { coreSectionKeys, extraSectionKeys } from '../types/resume'
import type { CoreSection, ExtraSection, ResumeData, ResumeSectionKey } from '../types/resume'

export const sectionLabels: Record<CoreSection | ExtraSection, string> = {
  summary: 'Summary',
  experience: 'Experience',
  education: 'Education',
  skills: 'Skills',
  projects: 'Projects',
  certifications: 'Certifications',
  languages: 'Languages',
  awards: 'Awards',
  publications: 'Publications',
  interests: 'Interests',
  volunteering: 'Volunteer experience',
  references: 'References',
}

export function customKey(id: string): `custom:${string}` {
  return `custom:${id}`
}

export function sectionOrder(data: Pick<ResumeData, 'customSections' | 'sectionOrder'>): ResumeSectionKey[] {
  const available = [...coreSectionKeys, ...extraSectionKeys, ...(data.customSections ?? []).map(section => customKey(section.id))]
  const saved = data.sectionOrder?.filter(key => available.includes(key)) ?? []
  return [...new Set([...saved, ...available])]
}

export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  if (from < 0 || to < 0 || from >= items.length || to >= items.length || from === to) return [...items]
  const result = [...items]
  result.splice(to, 0, ...result.splice(from, 1))
  return result
}
