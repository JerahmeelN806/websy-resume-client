import type { ResumeTemplate } from '../types/resume'

export const resumeTemplates = ['Ditgar', 'Azurill', 'Bronzor'] as const
const storageKey = 'websy_template_choice'
let pending: ResumeTemplate | null = null

export function readTemplateChoice(): ResumeTemplate | null {
  try {
    return resumeTemplates.find((template) => template === sessionStorage.getItem(storageKey)) ?? pending
  } catch {
    return pending
  }
}

export function chooseTemplate(template: ResumeTemplate) {
  pending = template
  try { sessionStorage.setItem(storageKey, template) } catch { /* Keep the in-memory choice. */ }
}

export function clearTemplateChoice() {
  pending = null
  try { sessionStorage.removeItem(storageKey) } catch { /* In-memory choice is already cleared. */ }
}
