import { customKey } from "./resumeSections";
import { templateLayouts } from "./resumeTemplates";
import type { ResumeData } from "../types/resume";

type Category = "Contact" | "Structure" | "Experience" | "Writing" | "Formatting";
type Rule = { category: Category; label: string; passed: boolean; fix: string; section: string };
const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;
const phone = /^\+?[0-9 ().-]{7,32}$/;
const verbs = /^(?:achiev\w*|analy[sz]\w*|automat\w*|built|build\w*|collaborat\w*|coordinat\w*|creat\w*|deliver\w*|design\w*|develop\w*|direct\w*|document\w*|draft\w*|establish\w*|evaluat\w*|facilitat\w*|fix\w*|grew|implement\w*|improv\w*|increas\w*|invent\w*|launch\w*|led|maintain\w*|manag\w*|measur\w*|mentor\w*|operat\w*|organiz\w*|plan\w*|produc\w*|provid\w*|reduc\w*|research\w*|resolv\w*|review\w*|sav\w*|ship\w*|streamlin\w*|support\w*|test\w*|train\w*|wrote|writ\w*)\b/i;
const stopWords = new Set("about after also and are because being can could each from have high how into its job like must new not only other our out over role should some such than that the their them then there these they this those through under use using want well what when where which while will with work would years you your".split(" "));
export const resumeWords = (value: string) => value.toLocaleLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}.+#-]*/gu)?.map(word => word.replace(/[.-]+$/u, "")) ?? [];
const words = resumeWords;
const canonical = (value: string) => words(value).join(" ");
const plain = (value: string) => value.replace(/[*_#]/g, "");
const lines = (value: string) => plain(value).split(/\n+/).map(line => line.trim().replace(/^[-•]\s+/, "")).filter(Boolean);

function date(value: string): { valid: boolean; value?: number; precision?: string } {
  if (!value.trim()) return { valid: true };
  const match = /^(\d{4})(?:-(0[1-9]|1[0-2]))?$/.exec(value.trim());
  if (match) return { valid: true, value: Number(match[1]) * 12 + Number(match[2] ?? 1), precision: match[2] ? "month" : "year" };
  const long = /^(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{4})$/i.exec(value.trim());
  if (!long) return { valid: false };
  const month = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(long[1].slice(0, 3).toLowerCase()) + 1;
  return { valid: true, value: Number(long[2]) * 12 + month, precision: "month" };
}

export function analyseResume(data: ResumeData, jobDescription = "") {
  const rules: Rule[] = [];
  const add = (category: Category, section: string, label: string, passed: boolean, fix: string) =>
    rules.push({ category, section, label, passed, fix });
  const hidden = new Set(data.hiddenSections);
  const { personalInfo, design } = data;
  const current = <T extends { hidden?: boolean }>(items: T[]) => items.filter(item => !item.hidden);
  const experience = hidden.has("experience") ? [] : current(data.experience);
  const education = hidden.has("education") ? [] : current(data.education);
  const skills = hidden.has("skills") ? [] : data.skills.filter(skill => skill.trim() && !data.hiddenSkills?.includes(skill));
  const summary = hidden.has("summary") ? "" : data.summary.trim();
  const custom = (data.customSections ?? []).filter(section => !hidden.has(customKey(section.id)) && current(section.items).length);
  const additional = Object.entries(data.extraSections ?? {}).filter(([key]) => !hidden.has(key as keyof NonNullable<ResumeData["extraSections"]>))
    .flatMap(([, items]) => current(items));
  const experienceLabels = experience.map(entry => entry.role || entry.company || "Untitled position");
  const body = [summary, ...skills, ...experience.flatMap(entry => [entry.role, entry.company, entry.description]),
    ...education.flatMap(entry => [entry.school, entry.degree]), ...[...additional, ...custom.flatMap(section => current(section.items))]
      .flatMap(entry => [entry.title, entry.organization, entry.description])].filter(Boolean);
  const checkContact = personalInfo.email.trim();
  add("Contact", "Personal info", "Full name", Boolean(personalInfo.fullName.trim()), "Enter your name as you want employers to see it.");
  add("Contact", "Personal info", "Valid email address", email.test(checkContact), "Provide an email address in a standard name@example.com format.");
  if (personalInfo.phone.trim()) add("Contact", "Personal info", "Readable phone number",
    phone.test(personalInfo.phone.trim()) && personalInfo.phone.replace(/\D/g, "").length >= 7,
    "Use digits with conventional separators and include a country code for international applications.");
  add("Structure", "Experience", "Visible experience entries", experience.some(entry => entry.role.trim() || entry.company.trim()), "Add applicable employment, internships or volunteer work. Use the most relevant experience you can substantiate.");
  add("Structure", "Education", "Visible education entries", education.some(entry => entry.school.trim() || entry.degree.trim()), "Include relevant training, qualifications, or education where applicable.");
  add("Structure", "Skills", "Visible skills", skills.length > 0, "List the tools or skills you can demonstrate, using the terminology common in your field.");
  if (custom.length) {
    const labels = custom.map(section => canonical(section.title));
    const reserved = new Set(["summary", "experience", "education", "skills", "projects", "certifications", "languages", "awards", "publications", "interests", "volunteer experience", "references"]);
    add("Structure", "Custom sections", "Unique and specific section headings",
      labels.every(label => label && !reserved.has(label)) && new Set(labels).size === labels.length,
      "Give each custom section a short, distinct title. Use the built-in section if its name already describes the content.");
  }
  if (experience.length) {
    const incomplete = experience.filter(entry => !entry.role.trim() || !entry.company.trim() || !entry.startDate.trim()
      || (!entry.current && !entry.endDate.trim()) || !entry.description.trim()).length;
    add("Experience", "Experience", "Complete experience entries", incomplete === 0, `${incomplete} incomplete ${incomplete === 1 ? "entry" : "entries"}. Add the role, organization, dates, and a concrete accomplishment where available.`);
  }
  const dated = [...experience.map((entry, index) => ({
    label: experienceLabels[index], start: date(entry.startDate), end: date(entry.current ? "" : entry.endDate),
  })), ...education.map(entry => ({ label: entry.school || entry.degree || "Untitled education", start: date(entry.startDate), end: date(entry.endDate) }))];
  if (dated.some(item => item.start.value || item.end.value || !item.start.valid || !item.end.valid)) {
    const problems = dated.filter(item => !item.start.valid || !item.end.valid ||
      (item.start.value !== undefined && item.end.value !== undefined && item.end.value < item.start.value));
    add("Experience", "Experience and education", "Valid, chronological dates", problems.length === 0,
      `Review dates for ${problems.slice(0, 4).map(item => item.label).join(", ")}. Use YYYY or MMM YYYY and place end dates after start dates.`);
    const formats = new Set(dated.flatMap(item => [item.start.precision, item.end.precision]).filter(Boolean));
    add("Experience", "Experience and education", "Consistent date precision", formats.size <= 1, "Use years throughout, or include months throughout where you know them.");
  }
  const descriptions = experience.flatMap(entry => lines(entry.description));
  if (descriptions.length > 0) {
    const active = descriptions.filter(line => verbs.test(line)).length;
    add("Writing", "Experience", "Action-oriented descriptions", active >= Math.ceil(descriptions.length / 2),
      "Begin more bullets with clear action verbs such as Designed or Led. Keep each claim factual. This rule uses a limited English verb list.");
  }
  const detail = [summary, ...experience.map(entry => entry.description), ...additional.map(entry => entry.description)]
    .flatMap(value => lines(value).flatMap(line => line.split(/(?<=[.!?])\s+/u)));
  if (detail.length) {
    add("Writing", "Descriptions", "Readable sentence length", detail.every(value => words(value).length <= 45),
      "Split sentences over 45 words into shorter sentences or bullets.");
    const phrases = detail.map(canonical).filter(value => words(value).length >= 5);
    add("Writing", "Descriptions", "No repeated descriptions", new Set(phrases).size === phrases.length,
      "Remove repeated sentences. Keep the strongest example and explain what was different in other roles.");
  }
  add("Formatting", "Design", "Readable body type", (design.fontSize ?? 10.5) >= 9.5,
    "Increase the body font to at least 9.5 points for easier reading.");

  const categories = [...new Set(rules.map(rule => rule.category))].map(category => {
    const assessed = rules.filter(rule => rule.category === category);
    return { category, passed: assessed.filter(rule => rule.passed).length, total: assessed.length };
  });
  const passed = rules.filter(rule => rule.passed).length;
  const score = Math.round(100 * passed / rules.length);
  const resumeWords = new Set(words(body.join(" ")));
  const frequency = new Map<string, number>();
  for (const word of words(jobDescription)) {
    if ((word.length < 3 && !["ui", "ux", "qa", "ai", "bi", "r"].includes(word)) || stopWords.has(word) || /^\d/.test(word)) continue;
    frequency.set(word, (frequency.get(word) ?? 0) + 1);
  }
  const tokens = [...frequency].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([term]) => term);
  const columns = design.columns && design.columns !== "template" ? design.columns : templateLayouts[design.template].columns;
  return { score, passed, total: rules.length, categories, issues: rules.filter(rule => !rule.passed),
    match: { matched: tokens.filter(term => resumeWords.has(term)), missing: tokens.filter(term => !resumeWords.has(term)) },
    usesColumns: columns !== "single",
  };
}
