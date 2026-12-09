# Websy Resume development progress

Last updated: 2026-12-09

## Completed and verified

- Phases 1–3: existing landing page, authentication presentation, typography, and the Reactive Resume-inspired scroll animation remain intact.
- Phase 4 PDF export: the client export dialog and protected API renderer support all 18 registered templates, A4 and US Letter, selectable text, embedded fonts, links, accent colors, multi-page output, safe filenames, print opening, save-before-export, loading/error/retry states, request deduplication, ownership checks, rate limits, payload/output limits, and timeouts.
- PDF production builds pass for the client and API. API PDF security tests pass (4/4).
- Earlier real-browser integration artifacts in `../websy-pdf-review` cover 36 short/long template exports plus editor and dashboard flows.
- Phase 5 dashboard data foundation: server-side pagination, title search and sorting; load-more support; rename, duplicate, delete, open, and PDF export actions. The previous first-ten-resumes limitation is removed.
- Phase 5 dashboard redesign: a sidebar, tablet rail and phone navigation, grid and list layouts, lazy document thumbnails, keyboard-accessible action popovers, native dialogs, loading skeletons, theme controls and an 18-template creation picker. Reference: Reactive Resume's MIT-licensed app shell and document library source. The redesign uses Websy's existing design tokens and renderer.
- Browser verification: the dashboard passed its interaction suite at 1920×1080, 1440×900, 1280×800, 768×1024, 390×844 and 360×800. The real PDF smoke test passed against local fixtures, including short and long exports, ownership checks, save-before-export, retry, dashboard printing and renderer failure handling.

## Implemented in this continuation

- Phases 6–7: responsive Write, Design and Page workspace, continuous live preview, exact PDF page navigation on demand, 18 selectable layouts, paper sizes, section and entry controls, typographic overrides and autosave recovery.
- Phases 8–9: browser-based PDF, Word and compatible JSON import with review, editable DOCX and versioned JSON downloads, and transparent heuristic resume checking with optional job keyword comparison.
- Phases 10–11: private-by-default sharing with selected contact fields, a public view, immediate link replacement and revocation, named checkpoints, automatic snapshots and non-destructive restore.
- Phases 12–14: cover-letter library and editor with three layouts and two export formats, linked application tracker with board and list views, and a tailoring workflow that creates a separate copy from approved edits.
- Phases 15–17: achievements library with de-duplication and resume insertion, persistent STAR interview preparation, and an optional writing assistant with explicit consent and separate review.
- Phase 18: profile and email settings, saved defaults, privacy controls, password change and reset, verification, session revocation, account export and confirmed account deletion. Fixed password hashes leaking into auth responses. Cookie mode is opt-in for hosting compatibility.
- Phases 19–21: shared visual treatments, keyboard alternatives, responsive views, lazy route loading and document parsing. Browser and API checks use isolated fixtures. The finished landing scroll sequence and typography were preserved.

## Remaining verification and deployment

- Authenticated pixel and motion comparison against the hosted reference was unavailable. Design was checked against the reference source, with Websy behavior verified in local browser fixtures.
- Production deployment and database migration remain pending. Production email and AI credentials were unavailable. Local fixture providers verified the request and response flows.
- Word export uses a single column and equivalent system fonts. Text-only PDF import requires some selectable text. The exact paginated canvas reflects the saved PDF and can be refreshed after editing; the Live preview updates immediately.
- Prisma's development CLI has an outstanding transitive Effect advisory. The API runtime omits the affected package. Both the client and the API runtime dependency audits reported zero advisories.

## Production configuration

- API requires `PDF_RENDERER_ORIGIN` pointing to the deployed client origin.
- Set `PDF_CHROMIUM_EXECUTABLE` only when the hosting image does not expose a compatible Chromium through Playwright.
- The API Dockerfile installs Chromium. The new migrations are additive and preserve existing rows. The API README documents migration order, configuration, backup and rollback.
- Optional AI values are `AI_API_URL`, `AI_API_KEY`, `AI_MODEL` and `AI_PROVIDER_LABEL`. Optional transactional email values are `EMAIL_API_URL`, `EMAIL_API_KEY`, `EMAIL_FROM` and `ACCOUNT_LINK_ORIGIN`.
- Bearer access remains the default. Cookie mode requires both `VITE_COOKIE_SESSION=true` and `SESSION_COOKIE_ENABLED=true`, along with a browser-compatible cookie policy.

## Continue from here

1. Read the API README before release. Verify a production backup by restoring it to an isolated database, run the migration rehearsal there, and obtain approval for the production migration and deployment window.
2. Apply the six migrations before deploying the API on Render. Verify existing client compatibility before deploying Vercel. Cover-letter PDF export requires the new renderer. Follow the API README for post-deployment checks with authorized test accounts.
3. Configure transactional email and optional AI only when credentials and provider setup are available. Test cookie mode on the actual client and API origins before enabling it.
4. Use client `npm run build` and `npm run lint`, API `npm run build`, `npx prisma validate` and `npm test`. To run `node test/workspace-browser.cjs`, build with `VITE_API_URL=http://localhost:4000`, start Vite preview on port 4173, and set `WEBSY_BROWSER_PACKAGE` to a directory with Playwright Core. Optional inputs are `WEBSY_BROWSER_EXECUTABLE`, `WEBSY_TEST_PDF`, `WEBSY_TEST_LONG_PDF` and `WEBSY_SCREENSHOT_DIR`.
5. Run the portable PDF suite with `node test/pdf-regression.cjs` from the client repository. Keep the API at port 4000 stopped before starting this suite. It starts an isolated API and database, applies all migrations and generates 36 real resume PDFs. Use `--smoke` for one template and editor/dashboard integration coverage. Set `WEBSY_TEST_PACKAGE` to the fixture directory containing Playwright Core, PDF.js, PGlite and pglite-socket. Use `WEBSY_BROWSER_EXECUTABLE` for a system browser. On Windows, if Prisma generation cannot touch a managed cache file, set `PRISMA_SCHEMA_ENGINE_BINARY` to the matching engine already installed by Prisma.

## Editor and document milestones

- Dashboard redesign verified at client commit `2f46b04`. Editor foundation, document exchange and resume check were committed at `5d31bd2`. Previous published client and API commits are `b9f3548` and `9cc8f61`.
- Verified career and account API changes are in local commit `2769c56`.
- Phase 6 has three panels on wide screens, a selectable side panel beside the page on tablets, and dedicated views on phones. Added optional sections, custom sections, entry and section ordering and visibility, undo/redo, limited text formatting, paper and typography controls, zoom, and offline save recovery.
- Phase 7 browser checks covered selecting all 18 templates without losing added sections, settings persistence after refresh, and 36 real PDF exports for short and long resumes. Landing animation source remains untouched.
- Phase 8 adds browser-based extraction and an editable review step for PDF, DOCX and compatible JSON. Browser verification parsed a real PDF, opened a generated DOCX, corrected a JSON field and saved it. Scanned PDFs require selectable text. Word export uses a single-column editable layout. JSON v1 preserves editable and hidden content.
- Phase 9 adds a local heuristic check with a rule breakdown, recommendations and independent job keyword matching. No external service or credentials are required.
- Node 22.23.5 checks passed for both production builds, frontend lint and Prisma schema validation. The browser suite passed the editor, document exchange, sharing, history, career and account flows and checked guest and authenticated screens at six requested viewport sizes, including scroll progress and reduced motion.
- The API integration suite passed with production-only dependencies. It covered authentication, listing, ownership, sharing, checkpoints, applications, achievements, interviews, provider consent, recovery, and the three real cover-letter PDFs. The migration fixture also started with existing user, resume and application records and verified their contents and relationships after all six migrations.
- The final Node 22 resume PDF regression passed all 36 documents, with short and long examples for all 18 templates. It also passed the protected download, ownership, A4/Letter layout, editor save-before-export, retry, dashboard print, and renderer-error checks.
- Additive migrations are `20261208000000_resume_shares`, `20261208010000_resume_history`, `20261208020000_cover_letters`, `20261208030000_application_details`, `20261208040000_career_workspace` and `20261208050000_account_security`.

## Final production release preparation

- Release branch for both repositories is `release/career-workspaces-2026-12-09`. The compatibility fix builds on client `ba6577d` and API `2769c56`. Production branches are still client `b9f3548` and API `9cc8f61`.
- The local browser suite verified text PDF and DOCX extraction and review, editable DOCX and versioned JSON downloads, resume checking, and tailoring into a separate copy. PDF import requires selectable text, and Word export uses an editable single-column layout. Resume checking uses local heuristics and does not predict a specific employer system's decisions.
- Six viewport sizes passed dashboard, editor and guest interaction checks, including landing scroll and reduced motion. Landing animation sources have no release diff. The comparison covered Reactive Resume's dashboard, document library and editor source. Authenticated visual and motion comparison against the hosted reference remains unavailable.
- Node.js 22 production builds and TypeScript checks passed for both repos. Client Oxlint, supplemental ESLint on changed code, Prisma validation, all five API tests with zero skips, and both runtime dependency audits passed. A full scan with the supplemental ESLint configuration flagged existing rules in document parsers, CommonJS browser tests, and the Express error handler. Neither repository has a checked-in ESLint configuration.
- Final PDF regression passed all 36 exports across the 18 resume templates and verified ownership, validation, save-before-export, retry, dashboard printing and renderer failure. Real Chromium also covered all three cover-letter layouts and verified that a legacy renderer can still export resumes. A cover-letter PDF request returns a retryable error while that renderer is live.
- The isolated Prisma migration rehearsal applied all six release migrations to seeded legacy data. A second deploy found no pending migrations and the account, resume, non-default template, design JSON and application were preserved. Production restore rehearsal and live database state still need verification.
- The release API exposes the allowlisted user fields in signup, both login modes, current-user, profile reads and updates, and account export. Integration checks covered these responses and fixture credential omission from application logs. The old API main source exposes bcrypt hashes in successful auth responses. Its actual Render deployment revision, historical exposure scope, and platform logging remain unverified. The API README records the incident review and rollback steps.
- Password recovery, verification and consent-based AI passed with local providers. With provider keys disabled, the API reports the optional functions as unavailable and core account access continues. Live provider configuration and delivery require access to the existing hosting accounts.
- No production migration ran in this release-preparation pass. The release requires one approval for the migration and production branch updates, plus hosting access, verified environment settings and a restorable backup. Use the order, commands and smoke checklist in the API README.
