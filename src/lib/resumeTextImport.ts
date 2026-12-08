import { emptyData } from "./normaliseResume";
import type { ResumeData } from "../types/resume";

const headings: Record<string, string> = {
  summary: "summary", "professional summary": "summary", profile: "summary", objective: "summary", "about me": "summary",
  experience: "experience", "work experience": "experience", "professional experience": "experience", employment: "experience",
  education: "education", qualifications: "education", "academic background": "education",
  skills: "skills", "technical skills": "skills", competencies: "skills",
  projects: "projects", certifications: "certifications", certificates: "certifications", languages: "languages",
  awards: "awards", publications: "publications", interests: "interests", references: "references",
  volunteer: "volunteering", volunteering: "volunteering", "volunteer experience": "volunteering",
};
const emailPattern = /[^\s<>()·|,;]+@[^\s<>()·|,;]+\.[a-z]{2,}/i;
const webPattern = /https?:\/\/[^\s<>·|]+|www\.[^\s<>·|]+/i;
const phonePattern = /(?:\+\d{1,3}[- .]?)?(?:\(?\d{3}\)?[- .]?)\d{3}[- .]?\d{4}(?:\b|$)/;
const datePattern = /\b((?:19|20)\d{2})\s*(?:–|—|-|to)\s*((?:19|20)\d{2}|present|current)\b/i;
const listSeparator = /\s*[·•|]\s*|\s*;\s*/;

function groups(lines: string[]) {
  const result: string[][] = [];
  let current: string[] = [];
  for (const line of lines) {
    if (!line) {
      if (current.length) result.push(current);
      current = [];
    } else current.push(line);
  }
  if (current.length) result.push(current);
  return result;
}

export function extractResumeData(source: string): { data: ResumeData; notices: string[] } {
  const lines = source.replace(/\r/g, "").split("\n").map(line => line.trim());
  const buckets = new Map<string, string[]>([["header", []]]);
  let key = "header";
  for (const line of lines) {
    const heading = line.toLowerCase().replace(/:$/, "");
    if (Object.hasOwn(headings, heading)) {
      key = headings[heading];
      if (!buckets.has(key)) buckets.set(key, []);
    } else buckets.get(key)?.push(line);
  }
  const data = emptyData();
  const header = (buckets.get("header") ?? []).filter(Boolean);
  const headerText = header.join("\n");
  data.personalInfo.email = headerText.match(emailPattern)?.[0] ?? "";
  data.personalInfo.phone = headerText.match(phonePattern)?.[0] ?? "";
  data.personalInfo.website = headerText.match(webPattern)?.[0] ?? "";
  const names = header.map(line => line.replace(emailPattern, "").replace(webPattern, "").replace(phonePattern, "")
    .replace(/^[\s·•|]+|[\s·•|]+$/g, "").trim()).filter(Boolean);
  const possibleName = names[0];
  const likelyName = Boolean(possibleName && /^\p{L}[\p{L} .,'’–—-]{1,75}$/u.test(possibleName) && possibleName.split(/\s+/).length >= 2);
  if (likelyName) data.personalInfo.fullName = possibleName;
  const role = likelyName ? names[1] : "";
  if (role && role.length <= 90 && !/[.!?]$/.test(role)) data.personalInfo.jobTitle = role;
  const remainder = names.filter((_, index) => !(index === 0 && likelyName) && !(index === 1 && data.personalInfo.jobTitle));
  if (remainder.length) data.customSections = [{
    id: crypto.randomUUID(), title: "Unsorted imported text",
    items: [{ id: crypto.randomUUID(), title: "", organization: "", date: "", description: remainder.join("\n") }],
  }];
  const content = (section: string) => buckets.get(section) ?? [];
  data.summary = content("summary").join("\n").trim();
  const experience = groups(content("experience"));
  data.experience = experience.map(([line, ...rest]) => {
    const [position, company, ...details] = line.split(listSeparator);
    const match = [line, ...rest].join(" ").match(datePattern);
    const end = match?.[2] ?? "";
    const current = /present|current/i.test(end);
    const description = [...details, ...rest].filter(detail => !match || detail.trim() !== match[0]).join("\n");
    return { id: crypto.randomUUID(), role: position, company: company?.replace(datePattern, "").trim() ?? "",
      startDate: match?.[1] ?? "", endDate: current ? "" : end, current, description };
  });
  data.education = groups(content("education")).map(([line, ...rest]) => {
    const [degree, school] = line.split(listSeparator);
    const date = [line, ...rest].join(" ").match(datePattern);
    const extra = rest.filter(detail => !date || detail.trim() !== date[0]).join(" · ");
    return { id: crypto.randomUUID(), degree, school: [school, extra].filter(Boolean).join(" · "), startDate: date?.[1] ?? "", endDate: date?.[2] ?? "" };
  });
  data.skills = [...new Set(content("skills").flatMap(line => line.split(/[·•|;,]/))
    .map(skill => skill.replace(/^-\s+/, "").trim()).filter(Boolean))];
  data.extraSections = {};
  for (const key of ["projects", "certifications", "languages", "awards", "publications", "interests", "volunteering", "references"] as const) {
    const list = groups(content(key));
    if (list.length) data.extraSections[key] = list.map(([title, ...rest]) => ({
      id: crypto.randomUUID(), title, organization: "", date: "", description: rest.join("\n"),
    }));
  }
  return { data, notices: ["Review the extracted fields. Multi-column layouts and unusual headings may change the reading order."] };
}
