# Websy Resume

## Document library and editor

Create or duplicate a resume from the document library. The editor has Write,
Design, and Page views, with all 18 templates sharing the same live document
renderer. Changes save automatically. Undo and Redo work within the current
editing session.

The export dialog offers PDF, DOCX, and JSON. PDF preserves the selected
template. Word uses editable paragraphs and headings in a single column, with
the resume's colour, paper, margins and typography settings translated to Word.

Import a PDF with selectable text, a DOCX file, or compatible JSON from
**New resume → Import a resume**. Files are read in the browser. The app sends
the reviewed resume data to the API only when you choose **Save and open**.
File size is limited to 8 MB. Check extracted fields and reading order before
saving, especially for PDFs with columns. Image-only PDFs require OCR elsewhere.

The Websy JSON document has `format: "websy-resume"`, `version: 1`, a
`title`, a `template` and a `data` object. The data contains editable
content, settings, section order and visibility. It includes hidden content
for backup and reimport. The importer also understands JSON Resume and
Reactive Resume structured exports. Review imported settings because Websy
uses its own layout, fonts and section structure.

**Check resume** uses equal-weight rules to flag common content and formatting
issues. Optional job description comparison runs in the browser and reports
exact keyword matches separately from the score.

## Career workspace

Sharing, version history and tailoring are available in the resume editor.
The dashboard links to the cover-letter builder, job application tracker,
career library, interview preparation, and account settings. Public resume
links contain only visible sections and the contact fields chosen by the
owner. The assistant and transactional email use optional backend provider
configuration. See the API repository’s README for setup and migrations.

## Resume PDF export

The editor and dashboard request `POST /api/resumes/:id/pdf` with the existing bearer token. The API loads the owner's saved resume and returns an in-memory PDF. The editor saves pending changes before requesting it. **Open to print** opens the same PDF in the browser's PDF viewer, which supplies the printer controls.

The API runs Playwright Chromium against the production build of `pdf-renderer.html`. That entry reuses the editor's React document, data normalization, fonts, and print rules. Chromium paginates selectable text and links onto A4 or US Letter paper. Figtree and Source Serif 4 are distributed under the SIL Open Font License. Characters outside those fonts use the Chromium host's installed fallback fonts.

### Local setup

1. Build the frontend with `npm run build`. Serve that build using `npm run preview -- --host 127.0.0.1 --port 4173`.
2. Set `PDF_RENDERER_ORIGIN=http://127.0.0.1:4173` on the API. The renderer must come from a **built** frontend, even if you use the Vite development server for the editor.
3. In the API repository, install Chromium with `npx playwright-core install chromium`. On Linux install its system dependencies as well with `npx playwright-core install --with-deps chromium`, or use the API Dockerfile. To use an existing browser, set `PDF_CHROMIUM_EXECUTABLE` to its absolute path.
4. Start the API with its existing PostgreSQL, JWT, and CORS settings. Add your editor's origin to `CLIENT_URL` and use the API URL as the frontend's `VITE_API_URL`.

### Deployment

For the existing production deployment, follow the API README's order for database migrations, Render and Vercel. The updated API can use the existing resume renderer while Vercel is deploying. Cover-letter PDF export requires the updated renderer. Physical files take precedence over the SPA fallback, including `/pdf-renderer.html` and `/assets/*`. Set the API's `PDF_RENDERER_ORIGIN` to the canonical HTTPS frontend origin, without a path or a redirect, and make sure the API can read those static files without deployment authentication. The renderer entry contains application code and fonts only. Private resume data is handed to an isolated Chromium page in memory and is never sent to Vercel or a third-party renderer.

For Render, deploy the API repository as a Docker web service using its Dockerfile. The image uses Node.js 22 and installs the Chromium build and Linux libraries matched to the locked Playwright version. Start staging on a 2 GB web-service instance and measure memory before selecting a smaller plan. [Render compute plan sizes](https://render.com/docs/compute-plans)

Each API process runs one export at a time, rejects excess work, and limits each account to eight requests per minute per instance. For multi-instance global rate limits, use a shared rate-limiter store. The render budget is 25 seconds, so configure any upstream timeout above that. Playwright closes each browser and cleans up its temporary profile, including after errors and cancelled connections. Websy returns the PDF from memory without storing a copy.

Chromium was chosen over browser print-to-file for a direct PDF download, and over a second PDF layout engine or external service so the export uses the same HTML and CSS without transferring resume data elsewhere. The trade-off is the Chromium runtime, its memory use, and the dependency on a reachable frontend build.

Run `npm run build && npm run test:pdf` in the API repository to verify export option and renderer traffic policies.

## Vite starter reference

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
