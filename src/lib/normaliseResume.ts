import { defaultTemplate, resolveTemplate } from './resumeTemplates'
import { extraSectionKeys } from '../types/resume'
import type { PersonalInfo, ResumeData, ResumeEducation, ResumeExperience, ResumeItem, ResumeSectionKey } from '../types/resume'
import { sectionOrder } from './resumeSections'

const emptyPersonal: PersonalInfo = {
  fullName: "",
  jobTitle: "",
  email: "",
  phone: "",
  location: "",
  website: "",
};
export const emptyData = (): ResumeData => ({
  personalInfo: { ...emptyPersonal },
  summary: "",
  experience: [],
  education: [],
  skills: [],
  design: { template: defaultTemplate, accentColor: "#14b8a6", typeface: "sans" },
});
const id = () => crypto.randomUUID();
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const string = (value: unknown) => (typeof value === "string" ? value : "");
const records = (value: unknown) => Array.isArray(value) ? value.filter(isRecord) : [];
const bounded = (value: unknown, min: number, max: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : undefined;
const resumeItems = (value: unknown): ResumeItem[] => records(value).map(item => ({
  id: string(item.id) || id(), title: string(item.title), organization: string(item.organization),
  date: string(item.date), description: string(item.description), hidden: item.hidden === true || undefined,
}));

export function normaliseData(value: unknown, storedTemplate: string): ResumeData {
  const base = emptyData();
  base.design.template = resolveTemplate(storedTemplate) ?? defaultTemplate;
  if (!isRecord(value)) return base;
  const personal = isRecord(value.personalInfo) ? value.personalInfo : {};
  const design = isRecord(value.design) ? value.design : {};
  const template = resolveTemplate(design.template) ?? base.design.template;
  const experiences = Array.isArray(value.experience)
    ? value.experience
        .filter(isRecord)
        .map((item): ResumeExperience => ({
          id: string(item.id) || id(),
          company: string(item.company),
          role: string(item.role),
          startDate: string(item.startDate),
          endDate: string(item.endDate),
          current: item.current === true,
          description: string(item.description),
          hidden: item.hidden === true || undefined,
        }))
    : [];
  const education = Array.isArray(value.education)
    ? value.education
        .filter(isRecord)
        .map((item): ResumeEducation => ({
          id: string(item.id) || id(),
          school: string(item.school || item.institution),
          degree: string(item.degree),
          startDate: string(item.startDate),
          endDate: string(item.endDate),
          hidden: item.hidden === true || undefined,
        }))
    : [];
  const extra = isRecord(value.extraSections) ? value.extraSections : {};
  const customSections = records(value.customSections).map(item => ({
    id: string(item.id) || id(), title: string(item.title), items: resumeItems(item.items),
  }));
  const known = sectionOrder({ customSections });
  const validKeys = (input: unknown) => Array.isArray(input)
    ? [...new Set(input.filter((key): key is ResumeSectionKey => known.includes(key)))]
    : undefined;
  return {
    personalInfo: {
      fullName: string(personal.fullName || personal.name),
      jobTitle: string(personal.jobTitle || personal.headline),
      email: string(personal.email),
      phone: string(personal.phone),
      location: string(personal.location),
      website: string(personal.website || personal.linkedin),
    },
    summary: string(value.summary),
    experience: experiences,
    education,
    skills: Array.isArray(value.skills)
      ? value.skills.filter(
          (skill): skill is string => typeof skill === "string",
        )
      : [],
    design: {
      template,
      accentColor: /^#[0-9a-fA-F]{6}$/.test(string(design.accentColor))
        ? string(design.accentColor)
        : base.design.accentColor,
      typeface: design.typeface === "serif" ? "serif" : "sans",
      paperSize: design.paperSize === "Letter" || design.paperSize === "A4" ? design.paperSize : undefined,
      fontSize: bounded(design.fontSize, 8, 16),
      lineSpacing: bounded(design.lineSpacing, 1, 2),
      pageMargin: bounded(design.pageMargin, 8, 28),
      sectionSpacing: bounded(design.sectionSpacing, .5, 3),
      columns: design.columns === "left" || design.columns === "right" || design.columns === "single" ? design.columns : undefined,
      sidebarSections: validKeys(design.sidebarSections),
    },
    extraSections: Object.fromEntries(extraSectionKeys.filter(key => Array.isArray(extra[key])).map(key => [key, resumeItems(extra[key])])),
    customSections,
    hiddenSkills: Array.isArray(value.hiddenSkills) ? value.hiddenSkills.filter((skill): skill is string => typeof skill === "string") : undefined,
    sectionOrder: validKeys(value.sectionOrder),
    hiddenSections: validKeys(value.hiddenSections),
  };
}
