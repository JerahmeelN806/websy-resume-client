import { normaliseData } from "./normaliseResume";
import type { ExtraSection, ResumeData } from "../types/resume";

export const exchangeFormat = "websy-resume";
export const exchangeVersion = 1;
export const maxImportSize = 8 * 1024 * 1024;
const maxResumeSize = 200 * 1024;
export type ImportedResume = { title: string; data: ResumeData; notices: string[] };
type RecordValue = Record<string, unknown>;

const record = (value: unknown): RecordValue | undefined =>
  value && typeof value === "object" && !Array.isArray(value) ? value as RecordValue : undefined;
const text = (value: unknown) => typeof value === "string" ? value : "";
const items = (value: unknown) => Array.isArray(value) ? value.flatMap(item => {
  const structured = record(item);
  return structured ? [structured] : [];
}) : [];
const first = (...values: unknown[]) => values.map(text).find(value => value.trim()) ?? "";
const bullets = (value: unknown) => Array.isArray(value) ? value.map(text).filter(Boolean).map(line => `- ${line}`).join("\n") : "";
const description = (summary: unknown, highlights: unknown) => [text(summary), bullets(highlights)].filter(Boolean).join("\n");
const titleFromFile = (name: string) => name.replace(/\.[^.]+$/, "").trim().slice(0, 150) || "Imported resume";

function richText(value: unknown) {
  const input = text(value);
  if (!input.includes("<")) return input;
  const fragment = document.createElement("template");
  fragment.innerHTML = input;
  function visit(node: Node, depth: number): string {
    if (depth > 60) return "";
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
    const tag = node.nodeName.toLowerCase();
    if (["script", "style", "iframe", "object", "svg", "template"].includes(tag)) return "";
    if (tag === "br") return "\n";
    const contents = Array.from(node.childNodes).map(child => visit(child, depth + 1)).join("");
    if (tag === "li") return `- ${contents.trim()}\n`;
    if (tag === "p" || tag === "div") return `${contents}\n`;
    if ((tag === "strong" || tag === "b") && contents.trim()) return `**${contents}**`;
    if ((tag === "em" || tag === "i") && contents.trim()) return `*${contents}*`;
    return contents;
  }
  return visit(fragment.content, 0).trim();
}

function reactiveData(json: RecordValue) {
  const basics = record(json.basics) ?? {};
  const sections = record(json.sections) ?? {};
  const summary = record(json.summary) ?? record(sections.summary) ?? {};
  const metadata = record(json.metadata) ?? {};
  const page = record(metadata.page) ?? {};
  const design = record(metadata.design) ?? {};
  const colours = record(design.colors) ?? {};
  const typography = record(metadata.typography) ?? {};
  const face = record(typography.body) ?? {};
  const sourceDate = (entry: RecordValue) => {
    const separate = text(entry.period).split(/\s+[–—-]\s+|\s+to\s+/);
    const end = first(entry.endDate, separate[1]);
    const current = /^(present|current)$/i.test(end);
    return { startDate: first(entry.startDate, separate[0]), endDate: current ? "" : end, current };
  };
  const extraMap: [ExtraSection, string][] = [
    ["projects", "projects"], ["certifications", "certifications"], ["languages", "languages"],
    ["awards", "awards"], ["publications", "publications"], ["interests", "interests"], ["volunteering", "volunteer"], ["references", "references"],
  ];
  const sectionItems = (key: string) => items(record(sections[key])?.items);
  const toEntry = (item: RecordValue) => ({
    id: text(item.id), hidden: item.hidden,
    title: first(item.title, item.name, item.position, item.language, item.network),
    organization: first(item.issuer, item.organization, item.company, item.publisher, item.fluency, item.username),
    date: first(item.date, item.period),
    description: [richText(first(item.description, item.summary, item.reference)), first(record(item.website)?.url, record(item.url)?.href)].filter(Boolean).join("\n"),
  });
  const customSections = [
    ...items(json.customSections),
    ...items(sections.custom),
  ].map(part => ({
    id: text(part.id) || crypto.randomUUID(), title: first(part.title, part.name),
    hidden: part.hidden, items: items(part.items).map(toEntry),
  }));
  const styleColor = first(colours.primary, record(metadata.theme)?.primary);
  const rgb = /^rgba?\(\s*(\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3})(?:,\s*[\d.]+)?\s*\)$/i.exec(styleColor);
  const accentColor = rgb ? "#" + rgb.slice(1, 4).map(channel => Math.min(255, Number(channel)).toString(16).padStart(2, "0")).join("") : styleColor;
  const extraSections = Object.fromEntries(extraMap.map(([key, source]) => [key, sectionItems(source).map(toEntry)]));
  const hiddenSections = [
    ...(summary.hidden === true || summary.visible === false ? ["summary"] : []),
    ...(["experience", "education", "skills"] as const).filter(key => record(sections[key])?.hidden === true || record(sections[key])?.visible === false),
    ...extraMap.filter(([, key]) => record(sections[key])?.hidden === true || record(sections[key])?.visible === false).map(([key]) => key),
    ...customSections.filter(part => part.hidden === true).map(part => `custom:${part.id}`),
  ];
  const skills = sectionItems("skills").flatMap(entry => [text(entry.name), ...(Array.isArray(entry.keywords) ? entry.keywords.map(text) : [])].filter(Boolean)
    .map(skill => ({ skill, hidden: entry.hidden === true || entry.visible === false })));
  return normaliseData({
    personalInfo: {
      fullName: basics.name, jobTitle: basics.headline, email: basics.email, phone: basics.phone,
      location: basics.location, website: first(basics.website, record(basics.website)?.url, record(basics.url)?.href),
    },
    summary: richText(first(summary.content, basics.summary)),
    experience: sectionItems("experience").map(item => ({
      ...sourceDate(item), id: item.id, role: first(item.position, item.role), company: first(item.company, item.name),
      hidden: item.hidden === true || item.visible === false, description: richText(first(item.description, item.summary)),
    })),
    education: sectionItems("education").map(item => ({
      ...sourceDate(item), id: item.id, degree: [text(item.degree), text(item.area)].filter(Boolean).join(", "),
      school: first(item.school, item.institution), hidden: item.hidden === true || item.visible === false,
    })),
    skills: [...new Set(skills.map(item => item.skill))],
    hiddenSkills: [...new Set(skills.filter(item => item.hidden).map(item => item.skill))],
    customSections, extraSections, hiddenSections,
    design: {
      paperSize: page.format === "letter" ? "Letter" : "A4",
      accentColor, typeface: /(?:^|\s)serif\b/i.test(text(face.fontFamily)) ? "serif" : "sans",
      fontSize: face.fontSize, lineSpacing: face.lineHeight,
    },
  }, text(metadata.template));
}

export function assertResumeSize(data: ResumeData) {
  if (new TextEncoder().encode(JSON.stringify(data)).byteLength > maxResumeSize) {
    throw new Error("The extracted resume exceeds 200 KB. Shorten it before saving.");
  }
}

export function serialiseResume(title: string, data: ResumeData) {
  return JSON.stringify({ format: exchangeFormat, version: exchangeVersion, title, template: data.design.template, data }, null, 2);
}

function isWebsyData(value: unknown) {
  const data = record(value);
  return data && (record(data.personalInfo) || typeof data.summary === "string" ||
    ["experience", "education", "skills", "customSections"].some(key => Array.isArray(data[key])));
}

function fromJsonResume(json: RecordValue) {
  const basics = record(json.basics) ?? {};
  const location = record(basics.location) ?? {};
  const extraMappings: readonly [ExtraSection, string][] = [
    ["projects", "projects"], ["certifications", "certificates"], ["languages", "languages"],
    ["awards", "awards"], ["publications", "publications"], ["interests", "interests"],
    ["volunteering", "volunteer"], ["references", "references"],
  ];
  const extraSections = Object.fromEntries(extraMappings.map(([key, source]) => [key, items(json[source]).map(entry => ({
    title: first(entry.name, entry.title, entry.language, entry.position),
    organization: first(entry.issuer, entry.organization, entry.awarder, entry.publisher, entry.fluency),
    date: first(entry.date, entry.releaseDate, entry.startDate),
    description: description(first(entry.description, entry.summary, entry.reference), entry.highlights),
  }))]));
  return normaliseData({
    personalInfo: {
      fullName: text(basics.name), jobTitle: text(basics.label), email: text(basics.email), phone: text(basics.phone),
      website: text(basics.url), location: [location.city, location.region, location.countryCode].map(text).filter(Boolean).join(", "),
    },
    summary: text(basics.summary),
    experience: items(json.work).map(entry => ({
      role: text(entry.position), company: first(entry.name, entry.company), startDate: text(entry.startDate),
      endDate: text(entry.endDate), description: description(entry.summary, entry.highlights),
    })),
    education: items(json.education).map(entry => ({
      school: text(entry.institution), degree: [entry.studyType, entry.area].map(text).filter(Boolean).join(", "),
      startDate: text(entry.startDate), endDate: text(entry.endDate),
    })),
    skills: [...new Set(items(json.skills).flatMap(entry => [text(entry.name), ...(Array.isArray(entry.keywords) ? entry.keywords.map(text) : [])]).filter(Boolean))],
    extraSections,
  }, "");
}

export function parseResumeJson(raw: string, filename: string): ImportedResume {
  let json: RecordValue | undefined;
  try { json = record(JSON.parse(raw.replace(/^\uFEFF/, ""))); }
  catch { throw new Error("This file contains invalid JSON."); }
  if (!json) throw new Error("Choose a Websy Resume or JSON Resume document.");
  let data: ResumeData;
  let title = titleFromFile(filename);
  let notices: string[] = [];
  const source = record(json.data) ?? json;
  if (json.format === exchangeFormat) {
    if (json.version !== exchangeVersion) throw new Error("This Websy Resume JSON version is unsupported.");
    if (!isWebsyData(json.data)) throw new Error("This export has no valid resume data.");
    data = normaliseData(json.data, text(json.template));
    title = text(json.title).trim().slice(0, 150) || title;
  } else if (record(source.basics) && record(source.sections)) {
    data = reactiveData(source);
    title = text(json.title).trim().slice(0, 150) || title;
    notices = ["Review the imported fields and layout. Photos, custom styles and some format-specific fields were skipped."];
  } else if (record(json.basics) || Array.isArray(json.work) || Array.isArray(json.education)) {
    data = fromJsonResume(json);
  } else if (isWebsyData(json.data) || isWebsyData(json)) {
    data = normaliseData(isWebsyData(json.data) ? json.data : json, text(json.template));
    title = text(json.title).trim().slice(0, 150) || title;
  } else {
    throw new Error("Choose a Websy Resume or JSON Resume document.");
  }
  assertResumeSize(data);
  return { title, data, notices };
}

export async function importResume(file: File, signal: AbortSignal): Promise<ImportedResume> {
  signal.throwIfAborted();
  if (!file.size || file.size > maxImportSize) throw new Error("Choose a file between 1 byte and 8 MB.");
  if (/\.json$/i.test(file.name)) return parseResumeJson(await file.text(), file.name);
  let source: string;
  if (/\.pdf$/i.test(file.name)) {
    const { extractPdfText } = await import("./pdfImport");
    source = await extractPdfText(new Uint8Array(await file.arrayBuffer()), signal);
  } else if (/\.docx$/i.test(file.name)) {
    const { extractDocxText } = await import("./docxExchange");
    signal.throwIfAborted();
    source = extractDocxText(new Uint8Array(await file.arrayBuffer()));
  } else {
    throw new Error("Choose a PDF, DOCX, or compatible JSON file.");
  }
  signal.throwIfAborted();
  if (!source.trim()) throw new Error("This file contains no readable text.");
  if (source.length > 150_000) throw new Error("The document contains too much text for one resume.");
  const { extractResumeData } = await import("./resumeTextImport");
  const result = extractResumeData(source);
  assertResumeSize(result.data);
  return { ...result, title: titleFromFile(file.name) };
}
