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
  if (json.format === exchangeFormat) {
    if (json.version !== exchangeVersion) throw new Error("This Websy Resume JSON version is unsupported.");
    if (!isWebsyData(json.data)) throw new Error("This export has no valid resume data.");
    data = normaliseData(json.data, text(json.template));
    title = text(json.title).trim().slice(0, 150) || title;
  } else if (record(json.basics) || Array.isArray(json.work) || Array.isArray(json.education)) {
    data = fromJsonResume(json);
  } else if (isWebsyData(json.data) || isWebsyData(json)) {
    data = normaliseData(isWebsyData(json.data) ? json.data : json, text(json.template));
    title = text(json.title).trim().slice(0, 150) || title;
  } else {
    throw new Error("Choose a Websy Resume or JSON Resume document.");
  }
  assertResumeSize(data);
  return { title, data, notices: [] };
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
