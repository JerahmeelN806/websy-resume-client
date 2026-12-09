import type { ResumeData } from "../types/resume";

export const categories = [
  ["achievement", "Achievement"], ["work", "Work accomplishment"], ["skill", "Skill"],
  ["project", "Project"], ["certification", "Certification"], ["education", "Education"], ["bullet", "Experience bullet"],
] as const;
export type Category = typeof categories[number][0];
export type Achievement = { id: string; title: string; content: string; category: Category; updatedAt: string };
export type Answer = { question: string; situation: string; task: string; action: string; result: string };
export type InterviewData = { notes: string; checklist: string[]; answers: Answer[] };
export type InterviewPlan = { id: string; title: string; applicationId: string | null; data: InterviewData; updatedAt: string };
export const categoryLabel = (value: Category) => categories.find(([key]) => key === value)?.[1] ?? "Entry";
const same = (first: string, second: string) => first.trim().replace(/\s+/g, " ").toLocaleLowerCase() === second.trim().replace(/\s+/g, " ").toLocaleLowerCase();

export function insertAchievement(data: ResumeData, entry: Achievement, experienceId?: string): ResumeData {
  const { title, content, category } = entry;
  if (category === "skill") {
    if (data.skills.some(skill => same(skill, title))) return data;
    return { ...data, skills: [...data.skills, title] };
  }
  if (category === "education") {
    if (data.education.some(item => same(item.degree, title) && same(item.school, content))) return data;
    return { ...data, education: [...data.education, { id: crypto.randomUUID(), degree: title, school: content, startDate: "", endDate: "" }] };
  }
  if (category === "project" || category === "certification") {
    const key = category === "project" ? "projects" : "certifications";
    const items = data.extraSections?.[key] ?? [];
    if (items.some(item => same(item.title, title) && same(item.description, content))) return data;
    const next = { id: crypto.randomUUID(), title, description: content, date: "", organization: "" };
    return { ...data, extraSections: { ...data.extraSections, [key]: [...items, next] } };
  }
  if (experienceId) {
    const position = data.experience.find(item => item.id === experienceId);
    const bullet = content || title;
    if (!position || position.description.split("\n").some(line => same(line.replace(/^[-•]\s+/, ""), bullet))) return data;
    return { ...data, experience: data.experience.map(item => item.id === experienceId ? {
      ...item, description: [item.description.trim(), `- ${bullet}`].filter(Boolean).join("\n"),
    } : item) };
  }
  const sections = data.customSections ?? [];
  const section = sections.find(item => same(item.title, "Achievements"));
  if (section?.items.some(item => same(item.title, title) && same(item.description, content))) return data;
  const item = { id: crypto.randomUUID(), title, description: content, date: "", organization: "" };
  return { ...data, customSections: section ? sections.map(part => part.id === section.id ? { ...part, items: [...part.items, item] } : part)
    : [...sections, { id: crypto.randomUUID(), title: "Achievements", items: [item] }] };
}

export const interviewQuestions = {
  General: [
    "Walk me through your background and what brought you to this role.",
    "Why are you interested in this team and this work?",
    "What would you want to learn in your first month?",
    "Which project best demonstrates the skills this role requires?",
  ],
  Behavioral: [
    "Tell me about a time you solved a problem with limited information.",
    "Describe a disagreement on a team and how you handled it.",
    "Tell me about a setback and what you changed afterward.",
    "Give an example of how you prioritized competing deadlines.",
  ],
  Engineering: [
    "Walk me through a technical trade-off you made and how you evaluated it.",
    "How would you investigate a problem that only appears in production?",
    "Describe a way you improved the reliability or accessibility of a system.",
  ],
  Design: [
    "How did user research change one of your design decisions?",
    "Show me a design trade-off you made and how you tested it.",
    "How have you worked with engineers to deliver accessible designs?",
  ],
  "Customer support": [
    "How did you handle a customer request you could not resolve on your own?",
    "Describe a time you turned recurring support feedback into an improvement.",
  ],
  Operations: [
    "Tell me about a process you improved and how you measured the effect.",
    "How do you handle unexpected changes when several teams depend on your work?",
  ],
};
export const interviewChecklist = [
  ["role", "Review the job description"], ["company", "Research the organization"],
  ["examples", "Prepare concrete examples"], ["questions", "Prepare questions for the interviewer"],
  ["logistics", "Confirm the date and meeting details"], ["practice", "Practice answers aloud"],
] as const;
