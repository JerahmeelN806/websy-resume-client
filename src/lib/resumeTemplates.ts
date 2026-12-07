type Layout = {
  description: string
  columns: 'single' | 'left' | 'right'
  header: 'full' | 'main' | 'sidebar'
  skills: 'inline' | 'list' | 'grid' | 'tags'
}

// Column and header placement adapted from the MIT-licensed Reactive Resume
// layouts. The first three entries preserve Websy's existing designs.
const layouts = {
  Ditgar: { description: 'Classic single column with a strong accent rule.', columns: 'single', header: 'full', skills: 'inline' },
  Azurill: { description: 'Full-width colour banner over a single column.', columns: 'single', header: 'full', skills: 'inline' },
  Bronzor: { description: 'Solid identity and skills rail on the left.', columns: 'left', header: 'sidebar', skills: 'list' },
  Chikorita: { description: 'Editorial main column with a coloured right rail.', columns: 'right', header: 'main', skills: 'list' },
  Ditto: { description: 'Full-bleed nameplate above a white two-column body.', columns: 'left', header: 'full', skills: 'list' },
  Gengar: { description: 'Colour-blocked identity rail and a highlighted summary.', columns: 'left', header: 'sidebar', skills: 'list' },
  Glalie: { description: 'Tinted left column with framed contact information.', columns: 'left', header: 'sidebar', skills: 'list' },
  Kakuna: { description: 'Centred identity and section labels with fine rules.', columns: 'single', header: 'full', skills: 'grid' },
  Lapras: { description: 'Outlined identity block and sections with inset labels.', columns: 'single', header: 'full', skills: 'grid' },
  Leafish: { description: 'Tinted header and a quiet right-hand skills column.', columns: 'right', header: 'full', skills: 'list' },
  Meowth: { description: 'Open header and uppercase section titles with warm rules.', columns: 'single', header: 'full', skills: 'grid' },
  Onyx: { description: 'Quiet single column with an underline beneath contact details.', columns: 'single', header: 'full', skills: 'grid' },
  Persian: { description: 'Centred uppercase name and compact monochrome rules.', columns: 'single', header: 'full', skills: 'inline' },
  Pikachu: { description: 'Coloured name card in the main column beside a skills rail.', columns: 'left', header: 'main', skills: 'list' },
  Porygon: { description: 'Framed contact cells, solid section bars, and tabular dates.', columns: 'single', header: 'full', skills: 'grid' },
  Rhyhorn: { description: 'Blue-style rules and bold sentence-case section headings.', columns: 'single', header: 'full', skills: 'grid' },
  Scizor: { description: 'Compact technical headings with a double header rule.', columns: 'single', header: 'full', skills: 'grid' },
  Smeargle: { description: 'Role-first editorial masthead and an open, rule-free body.', columns: 'single', header: 'full', skills: 'grid' },
} as const satisfies Record<string, Layout>

export type ResumeTemplate = keyof typeof layouts
export const resumeTemplates = Object.keys(layouts) as ResumeTemplate[]
export const defaultTemplate: ResumeTemplate = 'Ditgar'
export const templateLayouts: Readonly<Record<ResumeTemplate, Readonly<Layout>>> = layouts

const byName = new Map(resumeTemplates.map((id) => [id.toLowerCase(), id]))
export function resolveTemplate(value: unknown): ResumeTemplate | undefined {
  if (typeof value !== 'string') return undefined
  const key = value.trim().toLowerCase()
  return key === 'classic' ? defaultTemplate : byName.get(key)
}
