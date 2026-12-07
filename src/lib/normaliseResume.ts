import { defaultTemplate, resolveTemplate } from './resumeTemplates'
import type { PersonalInfo, ResumeData, ResumeEducation, ResumeExperience } from '../types/resume'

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
        }))
    : [];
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
    },
  };
}
