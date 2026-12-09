import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { customKey, sectionLabels, sectionOrder } from "./resumeSections";
import type { ResumeData, ResumeSectionKey } from "../types/resume";
import type { LetterData } from "./coverLetter";

const word = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const packageRels = "http://schemas.openxmlformats.org/package/2006/relationships";
const officeRels = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const contentTypes = "http://schemas.openxmlformats.org/package/2006/content-types";
const wordDocument = "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml";
const documentPart = "word/document.xml";
const typePart = "[Content_Types].xml";
const wordFileType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

function parseXml(value: Uint8Array) {
  const source = strFromU8(value);
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) throw new Error("The Word file contains unsupported XML.");
  const xml = new DOMParser().parseFromString(source, "application/xml");
  if (xml.querySelector("parsererror")) throw new Error("The Word file is damaged or unsupported.");
  return xml;
}

function validateZip(bytes: Uint8Array) {
  if (bytes.length < 22 || bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 3 || bytes[3] !== 4) {
    throw new Error("This file does not have a valid DOCX signature.");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let index = view.byteLength - 22; index >= Math.max(0, view.byteLength - 65_557); index--) {
    if (view.getUint32(index, true) !== 0x06054b50 || view.getUint16(index + 20, true) !== view.byteLength - index - 22) continue;
    if (view.getUint16(index + 4, true) || view.getUint16(index + 6, true) || view.getUint16(index + 10, true) > 512) {
      throw new Error("The Word container is too complex to import.");
    }
    return;
  }
  throw new Error("The Word file is damaged or unsupported.");
}

export function extractDocxText(bytes: Uint8Array) {
  validateZip(bytes);
  const seen = new Set<string>();
  const parts = unzipSync(bytes, { filter: entry => {
    if (/vbaproject|word\/activex|word\/embeddings/i.test(entry.name)) throw new Error("This Word file contains macros or embedded objects.");
    if (entry.name !== documentPart && entry.name !== typePart) return false;
    if (seen.has(entry.name) || entry.originalSize > 2_000_000) throw new Error("The Word document is too large or has duplicate parts.");
    seen.add(entry.name);
    return true;
  } });
  if (!parts[typePart] || !parts[documentPart]) throw new Error("This archive is missing the Word document.");
  const manifest = parseXml(parts[typePart]);
  const main = Array.from(manifest.getElementsByTagNameNS(contentTypes, "Override")).find(node => node.getAttribute("PartName") === "/word/document.xml");
  if (main?.getAttribute("ContentType") !== wordDocument) throw new Error("Choose a regular Word DOCX file.");
  const document = parseXml(parts[documentPart]);
  const body = document.getElementsByTagNameNS(word, "body")[0];
  if (!body) throw new Error("The Word document has no readable body.");
  const paragraphs = Array.from(body.getElementsByTagNameNS(word, "p")).map(paragraph =>
    Array.from(paragraph.getElementsByTagNameNS(word, "*")).map(node => {
      if (node.localName === "t") return node.textContent ?? "";
      if (node.localName === "tab") return "\t";
      return node.localName === "br" ? "\n" : "";
    }).join(""));
  return paragraphs.join("\n");
}

function xml(value: string) {
  // XML allows tabs, line feeds and carriage returns, but rejects other low control codes.
  // oxlint-disable-next-line eslint/no-control-regex
  return value.replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
const xmlHeader = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
type ParagraphStyle = "Title" | "Subtitle" | "Heading1" | "Normal";

function paragraph(value: string, style: ParagraphStyle = "Normal") {
  if (!value.trim()) return "";
  const runs = value.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).filter(Boolean).map(part => {
    const bold = /^\*\*.+\*\*$/.test(part);
    const italic = !bold && /^\*.+\*$/.test(part);
    const content = bold ? part.slice(2, -2) : italic ? part.slice(1, -1) : part;
    const format = bold ? "<w:rPr><w:b/></w:rPr>" : italic ? "<w:rPr><w:i/></w:rPr>" : "";
    return `<w:r>${format}<w:t xml:space="preserve">${xml(content)}</w:t></w:r>`;
  }).join("");
  return `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr>${runs}</w:p>`;
}

export function exportDocx(data: ResumeData) {
  const { personalInfo, design } = data;
  const prose = (value: string) => value.split(/\r?\n/).map(line => paragraph(line.replace(/^\s*-\s+/, "• "))).join("");
  const extra = (title: string, items: NonNullable<ResumeData["extraSections"]>[keyof NonNullable<ResumeData["extraSections"]>]) => {
    const content = (items ?? []).filter(item => !item.hidden)
      .map(item => paragraph([item.title, item.organization, item.date].filter(Boolean).join(" · "), "Subtitle") + prose(item.description)).join("");
    return content ? paragraph(title, "Heading1") + content : "";
  };
  const hidden = new Set(data.hiddenSections);
  const sections = sectionOrder(data).filter(key => !hidden.has(key)).map((key: ResumeSectionKey) => {
    if (key === "summary") return data.summary.trim() ? paragraph("Summary", "Heading1") + prose(data.summary) : "";
    if (key === "experience") {
      const visible = data.experience.filter(item => !item.hidden);
      return visible.length ? paragraph("Experience", "Heading1") + visible.map(item =>
        paragraph([item.role, item.company, [item.startDate, item.current ? "Present" : item.endDate].filter(Boolean).join(" – ")].filter(Boolean).join(" · "), "Subtitle")
        + prose(item.description)).join("") : "";
    }
    if (key === "education") {
      const visible = data.education.filter(item => !item.hidden);
      return visible.length ? paragraph("Education", "Heading1") + visible.map(item =>
        paragraph([item.degree, item.school, [item.startDate, item.endDate].filter(Boolean).join(" – ")].filter(Boolean).join(" · "), "Subtitle")).join("") : "";
    }
    if (key === "skills") {
      const visible = data.skills.filter(skill => skill.trim() && !data.hiddenSkills?.includes(skill));
      return visible.length ? paragraph("Skills", "Heading1") + paragraph(visible.join(" · ")) : "";
    }
    if (key in sectionLabels) {
      const kind = key as keyof NonNullable<ResumeData["extraSections"]>;
      return extra(sectionLabels[kind], data.extraSections?.[kind]);
    }
    const custom = data.customSections?.find(section => customKey(section.id) === key);
    return custom ? extra(custom.title, custom.items) : "";
  }).join("");
  const header = paragraph(personalInfo.fullName, "Title") + paragraph(personalInfo.jobTitle, "Subtitle") +
    paragraph([personalInfo.email, personalInfo.phone, personalInfo.location, personalInfo.website].filter(Boolean).join(" · "));
  return wordDocumentBlob(header + sections, design);
}

export function exportCoverLetterDocx(data: LetterData, paperSize: "A4" | "Letter") {
  const sender = paragraph(data.name, "Title") + paragraph([data.email, data.phone, data.location].filter(Boolean).join(" · "));
  const recipient = [data.date, data.manager, data.company].map(value => paragraph(value)).join("");
  const body = data.body.split(/\r?\n/).map(line => paragraph(line.replace(/^\s*-\s+/, "• "))).join("");
  return wordDocumentBlob(sender + recipient + paragraph(data.role, "Heading1") + paragraph(data.salutation) + body
    + paragraph(data.closing) + (data.closing ? paragraph(data.name) : ""), {
    paperSize, typeface: data.typeface, accentColor: data.accent, pageMargin: 16,
  });
}

function wordDocumentBlob(content: string, design: Omit<ResumeData["design"], "template">) {
  const isLetter = design.paperSize === "Letter";
  const margin = Math.round((design.pageMargin ?? 12) * 1440 / 25.4);
  const font = design.typeface === "serif" ? "Georgia" : "Calibri";
  const colour = /^#[0-9a-f]{6}$/i.test(design.accentColor) ? design.accentColor.slice(1) : "226B54";
  const size = Math.round((design.fontSize ?? 10.5) * 2);
  const line = Math.round((design.lineSpacing ?? 1.44) * 240);
  const space = Math.round((design.sectionSpacing ?? 1.25) * (design.fontSize ?? 10.5) * 20);
  const parts = {
    [typePart]: `${xmlHeader}<Types xmlns="${contentTypes}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${wordDocument}"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`,
    "_rels/.rels": `${xmlHeader}<Relationships xmlns="${packageRels}"><Relationship Id="rId1" Type="${officeRels}/officeDocument" Target="word/document.xml"/></Relationships>`,
    "word/_rels/document.xml.rels": `${xmlHeader}<Relationships xmlns="${packageRels}"><Relationship Id="rId1" Type="${officeRels}/styles" Target="styles.xml"/></Relationships>`,
    [documentPart]: `${xmlHeader}<w:document xmlns:w="${word}"><w:body>${content}<w:sectPr><w:pgSz w:w="${isLetter ? 12240 : 11906}" w:h="${isLetter ? 15840 : 16838}"/><w:pgMar w:top="${margin}" w:right="${margin}" w:bottom="${margin}" w:left="${margin}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`,
    "word/styles.xml": `${xmlHeader}<w:styles xmlns:w="${word}">
      <w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}"/><w:sz w:val="${size}"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="100" w:line="${line}" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
      <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
      <w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:pPr><w:keepNext/></w:pPr><w:rPr><w:b/><w:sz w:val="${size * 2}"/><w:color w:val="${colour}"/></w:rPr></w:style>
      <w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:pPr><w:keepNext/></w:pPr><w:rPr><w:b/></w:rPr></w:style>
      <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:pPr><w:keepNext/><w:spacing w:before="${space}" w:after="90"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="${colour}"/></w:rPr></w:style>
    </w:styles>`,
  };
  const zip = zipSync(Object.fromEntries(Object.entries(parts).map(([path, contents]) => [path, strToU8(contents)])));
  return new Blob([Uint8Array.from(zip).buffer], { type: wordFileType });
}
