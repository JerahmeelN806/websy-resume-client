export const letterLayouts = ["classic", "folio", "column"] as const;
export type LetterLayout = typeof letterLayouts[number];
export const letterFields = ["name", "email", "phone", "location", "company", "manager", "role", "date", "salutation", "closing", "body"] as const;
export type LetterField = typeof letterFields[number];
export type LetterData = Record<LetterField, string> & { layout: LetterLayout; typeface: "sans" | "serif"; accent: string };
export type CoverLetter = {
  id: string; title: string; resumeId: string | null; applicationId: string | null; data: LetterData; createdAt: string; updatedAt: string;
};
export const layoutLabels: Record<LetterLayout, string> = { classic: "Classic", folio: "Folio", column: "Column" };

export function normaliseLetter(raw: unknown): LetterData {
  const value = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
  const fields = Object.fromEntries(letterFields.map(field => [field, typeof value[field] === "string" ? value[field] : ""])) as Record<LetterField, string>;
  return {
    ...fields, typeface: value.typeface === "serif" ? "serif" : "sans",
    layout: value.layout === "folio" || value.layout === "column" ? value.layout : "classic",
    accent: typeof value.accent === "string" && /^#[0-9a-f]{6}$/i.test(value.accent) ? value.accent : "#34664e",
  };
}
