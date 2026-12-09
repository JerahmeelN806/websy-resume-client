const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const { readFile } = require("node:fs/promises");

const requireBrowser = process.env.WEBSY_BROWSER_PACKAGE
  ? createRequire(resolve(process.env.WEBSY_BROWSER_PACKAGE, "package.json"))
  : require;
const { chromium } = requireBrowser("playwright-core");
const app = process.env.WEBSY_TEST_APP || "http://127.0.0.1:4173";
const api = "http://localhost:4000";
const timestamp = "2026-12-01T12:00:00.000Z";
const makeResume = (i, title = `Resume ${String(i).padStart(2, "0")}`) => ({
  id: String(i), title, template: "Ditgar", createdAt: timestamp, updatedAt: timestamp,
  data: { personalInfo: { fullName: "Test Candidate" }, summary: "Test content" },
});

async function run() {
  assert(["localhost", "127.0.0.1"].includes(new URL(app).hostname), "Use a local build.");
  const browser = await chromium.launch({ executablePath: process.env.WEBSY_BROWSER_EXECUTABLE });
  const resumes = Array.from({ length: 15 }, (_, i) => makeResume(i + 1));
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const browserErrors = [];
  page.on("pageerror", error => browserErrors.push(error));
  await page.addInitScript(() => localStorage.setItem("websy_resume_token", "browser-fixture-session"));
  let rejectNextList = true;
  let rejectNextPatch = false;
  let nextId = 100;
  let share = null;
  let sharesCreated = 0;
  const versions = [];
  const letters = [];
  const jobs = [];
  const entries = [];
  const plans = [];
  const preferences = { theme: "dark", defaultTemplate: "Ditgar", paperSize: "A4", allowPublicSharing: true };
  let profile = { name: "Test User", email: "test@example.com", username: "test-user", preferences };
  const pdfFixture = process.env.WEBSY_TEST_LONG_PDF ? await readFile(process.env.WEBSY_TEST_LONG_PDF) : null;
  await page.context().route("**/api/**", async route => {
    const url = new URL(route.request().url());
    assert.equal(url.origin, api, "Build the client using the test API origin.");
    const method = route.request().method();
    const respond = (json, status = 200) => route.fulfill({ status, json, headers: { "access-control-allow-origin": app } });
    if (url.pathname === "/api/auth/me") return respond({ user: { name: "Test User", email: "test@example.com" } });
    if (url.pathname === "/api/account") {
      if (method === "PATCH") profile = { ...profile, ...route.request().postDataJSON() };
      return respond({ user: profile, emailAvailable: false });
    }
    if (url.pathname === "/api/account/sessions") return respond({ sessions: [{ id: "session", device: "Test browser", createdAt: timestamp, expiresAt: timestamp, current: true }] });
    if (url.pathname === "/api/account/forgot-password") return respond({ error: { message: "Email delivery is not configured for Websy Resume." } }, 503);
    if (url.pathname === "/api/assistant/availability") return respond({ available: true, provider: "Local fixture" });
    if (url.pathname === "/api/assistant/suggest") {
      assert.equal(route.request().postDataJSON().consent, true);
      return respond({ suggestion: "Reviewed writing suggestion." });
    }
    if (url.pathname.startsWith("/api/cover-letters")) {
      const id = url.pathname.split("/").at(3);
      if (id === "links") return respond({ resumes: resumes.map(({ id, title }) => ({ id, title })), applications: jobs });
      if (!id && method === "POST") {
        const letter = { id: "letter-1", applicationId: null, resumeId: null, ...route.request().postDataJSON(), updatedAt: timestamp };
        letters.push(letter);
        return respond({ letter }, 201);
      }
      if (!id) return respond({ letters, totalPages: 1 });
      const letter = letters.find(item => item.id === id);
      assert.ok(letter);
      if (method === "PATCH") Object.assign(letter, route.request().postDataJSON());
      return respond({ letter });
    }
    if (url.pathname.startsWith("/api/applications")) {
      const id = url.pathname.split("/").at(3);
      if (id === "links") return respond({ resumes, letters });
      if (!id && method === "POST") {
        const application = { id: "job-1", resume: null, coverLetters: [], ...route.request().postDataJSON() };
        jobs.push(application);
        return respond({ application }, 201);
      }
      if (id && method === "PATCH") Object.assign(jobs.find(item => item.id === id), route.request().postDataJSON());
      return respond({ applications: jobs, page: 1, pages: 1, total: jobs.length, stats: Object.fromEntries(jobs.map(job => [job.status, 1])) });
    }
    if (url.pathname.startsWith("/api/career/achievements")) {
      if (method === "POST") {
        const entry = { id: "entry-1", ...route.request().postDataJSON(), updatedAt: timestamp };
        entries.push(entry);
        return respond({ entry }, 201);
      }
      return respond({ entries, pages: 1 });
    }
    if (url.pathname.startsWith("/api/career/interviews")) {
      const id = url.pathname.split("/").at(4);
      if (!id && method === "POST") {
        const plan = { id: "plan-1", ...route.request().postDataJSON(), updatedAt: timestamp };
        plans.push(plan);
        return respond({ plan }, 201);
      }
      if (id) return respond({ plan: plans.find(item => item.id === id) });
      return respond({ plans, applications: jobs, pages: 1 });
    }
    if (url.pathname.startsWith("/api/public/resumes/")) {
      assert.equal(route.request().headers().authorization, undefined);
      if (!share || !url.pathname.endsWith(share.slug)) return respond({ error: { message: "Unavailable" } }, 404);
      return respond({ data: { personalInfo: { fullName: "Public Fixture" }, summary: "Test public content" }, template: "Ditgar" });
    }
    if (url.pathname === "/api/resumes") {
      if (method === "POST") {
        const resume = { ...makeResume(nextId++), ...route.request().postDataJSON() };
        resumes.unshift(resume);
        return respond({ resume }, 201);
      }
      if (rejectNextList) {
        rejectNextList = false;
        return respond({ error: { message: "Test load failure" } }, 503);
      }
      const query = url.searchParams.get("search").toLowerCase();
      const page = Number(url.searchParams.get("page"));
      const limit = Number(url.searchParams.get("limit"));
      const order = url.searchParams.get("sort");
      const items = resumes.filter(resume => resume.title.toLowerCase().includes(query));
      if (order === "name_desc") items.sort((a, b) => b.title.localeCompare(a.title));
      return respond({ resumes: items.slice((page - 1) * limit, page * limit), pagination: { page, total: items.length, totalPages: Math.ceil(items.length / limit) } });
    }
    const [, , , id, operation] = url.pathname.split("/");
    const index = resumes.findIndex(resume => resume.id === id);
    const resume = resumes[index];
    assert.ok(resume);
    if (operation === "pdf" && pdfFixture) return route.fulfill({
      status: 200, contentType: "application/pdf", body: pdfFixture, headers: { "access-control-allow-origin": app },
    });
    if (operation === "sharing") {
      if (method === "PUT") {
        const { contactFields, regenerate } = route.request().postDataJSON();
        const slug = !share || regenerate ? String(++sharesCreated).padStart(43, "0") : share.slug;
        share = { slug, contactFields };
      }
      if (method === "DELETE") {
        share = null;
        return route.fulfill({ status: 204, headers: { "access-control-allow-origin": app } });
      }
      return respond({ share });
    }
    if (operation === "versions") {
      const [, , , , , versionId, action] = url.pathname.split("/");
      if (method === "POST" && !versionId) {
        const spec = route.request().postDataJSON();
        if (spec.kind === "automatic") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": app } });
        const version = { ...structuredClone(resume), id: String(versions.length + 1), kind: spec.kind, label: spec.name };
        versions.unshift(version);
        return respond({ version }, 201);
      }
      if (!versionId) return respond({ versions });
      const version = versions.find(item => item.id === versionId);
      assert.ok(version);
      if (action === "restore") {
        Object.assign(resume, { title: version.title, template: version.template, data: structuredClone(version.data) });
        return respond({ resume });
      }
      return respond({ version });
    }
    if (operation === "duplicate") {
      const copy = { ...resume, id: "copy", title: resume.title + " (Copy)" };
      resumes.unshift(copy);
      return respond({ resume: copy }, 201);
    }
    if (method === "DELETE") {
      resumes.splice(index, 1);
      return route.fulfill({ status: 204, headers: { "access-control-allow-origin": app } });
    }
    if (method === "PATCH") {
      if (rejectNextPatch) {
        rejectNextPatch = false;
        return respond({ error: { message: "Test save failure" } }, 503);
      }
      Object.assign(resume, route.request().postDataJSON());
    }
    return respond({ resume });
  });
  try {
    await page.goto(app + "/dashboard");
    await page.getByRole("alert").getByText("Test load failure").waitFor();
    await page.getByRole("button", { name: "Retry" }).click();
    await page.locator(".wd-card").first().waitFor();
    await page.waitForFunction(() => document.querySelector(".wd-thumbnail h1")?.textContent === "Test Candidate");
    assert.equal(await page.locator(".wd-card").count(), 12);
    await page.getByRole("button", { name: "Load more resumes" }).click();
    await page.getByRole("link", { name: /^Resume 15/ }).waitFor();
    assert.equal(await page.locator(".wd-card").count(), 15);
    await page.getByRole("searchbox", { name: "Search resumes" }).fill("resume 01");
    await page.waitForFunction(() => document.querySelectorAll(".wd-card").length === 1);
    const menu = () => page.getByRole("button", { name: "Actions for Resume 01", exact: true });
    await menu().focus();
    await page.keyboard.press("Enter");
    await page.getByRole("button", { name: "Rename", exact: true }).click();
    await page.getByRole("textbox", { name: "Resume name" }).fill("Resume 01 revised");
    await page.getByRole("button", { name: "Save name" }).click();
    await page.getByRole("link", { name: /^Resume 01 revised/ }).waitFor();
    const revised = () => page.getByRole("button", { name: "Actions for Resume 01 revised", exact: true });
    await revised().click();
    await page.getByRole("button", { name: "Duplicate", exact: true }).click();
    await page.getByRole("button", { name: "Actions for Resume 01 revised (Copy)", exact: true }).click();
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await page.getByRole("button", { name: "Delete resume", exact: true }).click();
    await page.getByRole("status").getByText("Resume deleted.").waitFor();
    await page.getByRole("searchbox").fill("");
    await page.getByRole("combobox", { name: "Sort resumes" }).selectOption("name_desc");
    await page.waitForFunction(() => document.querySelector(".wd-card-name")?.textContent === "Resume 15");
    await page.getByRole("button", { name: "List view" }).click();
    await page.getByRole("button", { name: "Account and appearance" }).click();
    await page.getByRole("radio", { name: "Dark" }).check();
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("html").getAttribute("data-websy-theme"), "dark");
    await page.reload();
    assert.equal(await page.getByRole("button", { name: "List view" }).getAttribute("aria-pressed"), "true");
    assert.equal(await page.locator("html").getAttribute("data-websy-theme"), "dark");
    await page.getByRole("button", { name: "Grid view" }).click();
    for (const [width, height] of [[1920, 1080], [1440, 900], [1280, 800], [768, 1024], [390, 844], [360, 800]]) {
      await page.setViewportSize({ width, height });
      assert.equal(await page.evaluate(() => document.querySelector(".wd-library").scrollWidth <= document.querySelector(".wd-library").clientWidth), true, `Layout overflow at ${width}`);
      if (process.env.WEBSY_SCREENSHOT_DIR) await page.screenshot({ path: resolve(process.env.WEBSY_SCREENSHOT_DIR, `dashboard-${width}.png`) });
    }
    await page.getByRole("button", { name: "Account and appearance" }).click();
    await page.getByRole("dialog", { name: "Account" }).waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "New resume", exact: true }).click();
    assert.equal(await page.getByRole("dialog").locator("option").count(), 18);
    await page.keyboard.press("Escape");
    console.log("Dashboard browser checks passed at all six viewports.");

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(app + "/editor?id=1");
    const preview = page.locator(".resume-editor-preview");
    await preview.getByText("Test Candidate").waitFor();
    const title = page.getByRole("textbox", { name: "Resume title" });
    rejectNextPatch = true;
    await title.fill("Editor persistence test");
    await page.getByRole("status").getByText("Couldn't save").waitFor();
    await page.getByRole("button", { name: "Retry save" }).click();
    await page.getByRole("status").getByText("Saved", { exact: true }).first().waitFor();
    await page.getByRole("button", { name: "Summary", exact: true }).click();
    await page.getByRole("textbox", { name: "Professional summary" }).fill("**Document test**\n- Accessible output");
    await preview.locator("strong").getByText("Document test").waitFor();
    await preview.locator(".cv-bullets").getByText("Accessible output").waitFor();
    await page.getByRole("button", { name: "Projects", exact: true }).click();
    await page.getByRole("button", { name: "Add entry", exact: false }).click();
    await page.getByRole("textbox", { name: "Title", exact: true }).fill("Project fixture");
    await preview.getByText("Project fixture").waitFor();
    await page.getByRole("button", { name: "Hide Projects section", exact: true }).click();
    await preview.getByText("Project fixture").waitFor({ state: "detached" });
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await preview.getByText("Project fixture").waitFor();
    await page.getByRole("button", { name: "Redo", exact: true }).click();
    await preview.getByText("Project fixture").waitFor({ state: "detached" });
    await page.getByRole("button", { name: "Show Projects section", exact: true }).click();
    await page.getByRole("button", { name: "Add custom section" }).click();
    await page.getByRole("textbox", { name: "Section heading" }).fill("Community");
    await page.getByRole("button", { name: "Add entry", exact: false }).click();
    await page.getByRole("textbox", { name: "Title", exact: true }).fill("Volunteer fixture");
    await preview.getByText("Volunteer fixture").waitFor();
    await page.getByRole("button", { name: "Move Community section up" }).click();
    const select = page.getByRole("combobox", { name: "Template", exact: true });
    assert.equal(await select.locator("option").count(), 18);
    for (const option of await select.locator("option").evaluateAll(choices => choices.map(choice => choice.value))) {
      await select.selectOption(option);
      await page.waitForFunction(value => document.querySelector(".resume-editor-preview article")?.dataset.template === value, option);
      await preview.getByText("Volunteer fixture").waitFor();
    }
    await page.getByRole("combobox", { name: "Paper size", exact: true }).selectOption("Letter");
    await page.getByRole("combobox", { name: "Columns", exact: true }).selectOption("left");
    await page.getByText("Sidebar sections", { exact: true }).click();
    await page.getByRole("checkbox", { name: "Projects", exact: true }).check();
    await preview.locator(".cv-sidebar").getByText("Project fixture").waitFor();
    await page.getByRole("combobox", { name: "Columns", exact: true }).selectOption("single");
    await page.getByRole("status").getByText("Saved", { exact: true }).first().waitFor();
    await page.reload();
    assert.equal(await title.inputValue(), "Editor persistence test");
    await preview.getByText("Volunteer fixture").waitFor();
    assert.equal(await preview.getAttribute("data-size"), "Letter");
    assert.equal(await preview.locator("article").getAttribute("data-template"), "Smeargle");
    for (const [width, height] of [[1920, 1080], [1440, 900], [1280, 800], [768, 1024], [390, 844], [360, 800]]) {
      await page.setViewportSize({ width, height });
      if (width < 1151) await page.getByRole("button", { name: "Page", exact: true }).click();
      await preview.waitFor();
      assert.equal(await page.evaluate(() => document.querySelector(".wre-editor").scrollWidth <= document.querySelector(".wre-editor").clientWidth), true, `Editor overflow at ${width}`);
      if (process.env.WEBSY_SCREENSHOT_DIR) await page.screenshot({ path: resolve(process.env.WEBSY_SCREENSHOT_DIR, `editor-${width}.png`) });
    }
    await page.getByRole("button", { name: "Zoom in" }).click();
    assert.equal(await page.getByRole("button", { name: "Fit to screen" }).getAttribute("aria-pressed"), "false");
    await page.getByRole("button", { name: "Fit to screen" }).click();
    if (pdfFixture) {
      await page.getByRole("button", { name: "PDF pages", exact: true }).click();
      await page.getByRole("button", { name: "Next page" }).click();
      await page.getByText(/^Page 2 of /).waitFor();
      await page.getByRole("button", { name: "Live preview", exact: true }).click();
    }
    await page.getByRole("button", { name: "Design", exact: true }).click();
    await page.getByRole("combobox", { name: "Template", exact: true }).waitFor();
    await page.getByRole("button", { name: "Write", exact: true }).click();
    await page.getByRole("textbox", { name: "Full name", exact: true }).waitFor();
    await page.evaluate(() => {
      Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
      window.dispatchEvent(new Event("offline"));
    });
    await page.getByRole("status").getByText("Offline").waitFor();
    await title.fill("Offline title");
    const recoveredSave = page.waitForResponse(response => response.request().method() === "PATCH" && response.ok());
    await page.evaluate(() => {
      Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
      window.dispatchEvent(new Event("online"));
    });
    await recoveredSave;
    await page.getByRole("status").getByText("Saved", { exact: true }).first().waitFor();
    assert.equal(resumes.find(resume => resume.id === "1").title, "Offline title");
    await page.getByRole("button", { name: "Check resume" }).click();
    const check = page.getByRole("dialog", { name: "Resume check" });
    await check.getByText("Valid email address", { exact: true }).waitFor();
    const initialScore = await check.getByRole("progressbar").getAttribute("value");
    await check.getByRole("button", { name: "Job match" }).click();
    await check.getByRole("textbox", { name: "Job description" }).fill("Accessible output and Kubernetes.");
    await check.getByText("accessible", { exact: true }).waitFor();
    await check.getByText("kubernetes", { exact: true }).waitFor();
    assert.equal(await check.getByRole("progressbar").getAttribute("value"), initialScore);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Share resume" }).click();
    const sharing = page.getByRole("dialog", { name: "Share resume" });
    await sharing.getByText("This resume is private.").waitFor();
    await sharing.getByRole("checkbox", { name: "Full name", exact: true }).check();
    await sharing.getByRole("button", { name: "Enable public link" }).click();
    const link = await sharing.getByRole("textbox", { name: "Public link" }).inputValue();
    const popup = page.waitForEvent("popup");
    await sharing.getByRole("link", { name: "Preview", exact: true }).click();
    const sharedPage = await popup;
    await sharedPage.getByRole("heading", { name: "Public Fixture" }).waitFor();
    assert.match(await sharedPage.locator('meta[name="robots"]').getAttribute("content"), /noindex/);
    await sharing.getByRole("button", { name: "Regenerate" }).click();
    await sharing.getByRole("button", { name: "Replace link" }).click();
    await sharing.getByRole("status").getByText(/previous link is revoked/).waitFor();
    await sharedPage.goto(link);
    await sharedPage.getByRole("heading", { name: "Resume unavailable" }).waitFor();
    await sharedPage.close();
    await sharing.getByRole("button", { name: "Disable sharing" }).click();
    await sharing.getByRole("button", { name: "Revoke link" }).click();
    await sharing.getByText("This resume is private.").waitFor();
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Version history" }).click();
    const history = page.getByRole("dialog", { name: "Version history" });
    await history.getByRole("textbox", { name: "Checkpoint name" }).fill("Before revisions");
    await history.getByRole("button", { name: "Save checkpoint" }).click();
    await history.getByRole("status").getByText("Checkpoint saved.").waitFor();
    await page.keyboard.press("Escape");
    await title.fill("Revisions before restore");
    await page.getByRole("status").getByText("Saved", { exact: true }).first().waitFor();
    await page.getByRole("button", { name: "Version history" }).click();
    await history.getByRole("button", { name: /Before revisions/ }).click();
    await history.getByRole("button", { name: "Restore version", exact: true }).click();
    await history.getByRole("button", { name: "Restore selected version" }).click();
    await history.waitFor({ state: "detached" });
    assert.equal(await title.inputValue(), "Offline title");

    const openExport = () => page.getByRole("button", { name: "Download PDF", exact: true }).click();
    const exportDialog = () => page.getByRole("dialog", { name: "Export resume" });
    const downloadFile = async name => {
      const download = page.waitForEvent("download");
      await exportDialog().getByRole("button", { name }).click();
      const file = await download;
      return { name: file.suggestedFilename(), buffer: await readFile(await file.path()) };
    };
    await openExport();
    const json = await downloadFile("Download JSON");
    assert.match(json.name, /\.json$/);
    const contents = JSON.parse(json.buffer);
    assert.equal(contents.format, "websy-resume");
    assert.equal(contents.version, 1);
    assert.equal(contents.data.customSections[0].title, "Community");
    const docx = await downloadFile("Download Word");
    assert.match(docx.name, /\.docx$/);
    assert.equal(docx.buffer.readUInt32LE(), 0x04034b50);
    await page.keyboard.press("Escape");
    async function upload(file) {
      await page.getByRole("button", { name: "New resume", exact: true }).click();
      await page.locator("input[type=file]").setInputFiles(file);
      return page.getByRole("dialog", { name: "Review imported resume" });
    }
    await page.goto(app + "/dashboard");
    let review = await upload({ name: "invalid.pdf", mimeType: "application/pdf", buffer: Buffer.from("bad signature") });
    await review.getByRole("alert").getByText(/valid PDF signature/).waitFor();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    review = await upload({ ...docx, mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
    await review.getByRole("textbox", { name: "Full name" }).waitFor();
    assert.equal(await review.getByRole("textbox", { name: "Full name" }).inputValue(), "Test Candidate");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    if (process.env.WEBSY_TEST_PDF) {
      review = await upload(process.env.WEBSY_TEST_PDF);
      await review.getByRole("textbox", { name: "Full name" }).waitFor();
      assert.match(await review.getByRole("textbox", { name: "Full name" }).inputValue(), /Zoë García/i);
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
    }
    review = await upload({ name: "reactive.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({
      basics: { name: "Reactive Fixture", email: "example@example.com" },
      summary: { content: "<p><strong>Verified text</strong><script>ignore-script</script></p>" },
      sections: { projects: { items: [{ name: "Example project", description: "<p>Research</p>" }] } },
      metadata: { template: "ditgar" },
    })) });
    await review.getByRole("textbox", { name: "Full name" }).waitFor();
    assert.equal(await review.getByRole("textbox", { name: "Full name" }).inputValue(), "Reactive Fixture");
    assert.equal(await review.getByRole("textbox", { name: "Summary", exact: true }).inputValue(), "**Verified text**");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    review = await upload({ ...json, mimeType: "application/json" });
    await review.getByRole("textbox", { name: "Full name" }).fill("Reviewed Candidate");
    await review.getByRole("button", { name: "Save and open" }).click();
    await page.waitForURL(/editor\?id=100$/);
    assert.equal(resumes.find(resume => resume.id === "100").data.personalInfo.fullName, "Reviewed Candidate");
    await page.getByRole("button", { name: "Check resume" }).click();
    await page.getByRole("button", { name: "Job match" }).click();
    await page.getByRole("button", { name: "Tailor a copy" }).click();
    await page.getByRole("textbox", { name: "Name for the new resume" }).fill("Targeted fixture");
    await page.getByRole("textbox", { name: "Review or edit the summary for the copy" }).fill("Approved targeted summary.");
    await page.getByRole("checkbox", { name: "Apply this edited summary" }).check();
    await page.getByRole("button", { name: "Create tailored copy" }).click();
    await page.waitForURL(/editor\?id=101$/);
    assert.equal(resumes.find(resume => resume.id === "101").data.summary, "Approved targeted summary.");
    assert.notEqual(resumes.find(resume => resume.id === "100").data.summary, "Approved targeted summary.");

    await page.goto(app + "/applications");
    await page.getByRole("button", { name: "Save a job" }).click();
    await page.getByRole("textbox", { name: "Job title" }).fill("Frontend engineer");
    await page.getByRole("textbox", { name: "Company" }).fill("Local Studio");
    await page.getByRole("button", { name: "Save application" }).click();
    await page.getByRole("combobox", { name: "Status for Frontend engineer at Local Studio" }).selectOption("interviewing");
    await page.getByRole("status").getByText(/Moved Frontend engineer to Interviewing/).waitFor();
    await page.getByRole("button", { name: "List view" }).click();
    await page.getByRole("button", { name: /Frontend engineer/ }).waitFor();

    await page.goto(app + "/cover-letters");
    await page.getByRole("button", { name: "New letter" }).click();
    await page.waitForURL(/cover-letters\/letter-1$/);
    await page.getByRole("textbox", { name: "Cover letter title" }).fill("Letter fixture");
    await page.getByText("Message", { exact: true }).click();
    await page.getByRole("textbox", { name: "Letter body" }).fill("Cover letter body fixture.");
    await page.getByRole("combobox", { name: "Layout", exact: true }).selectOption("column");
    await page.getByRole("combobox", { name: "Linked application" }).selectOption("job-1");
    await page.getByRole("status").getByText("Saved", { exact: true }).first().waitFor();
    assert.equal(letters[0].applicationId, "job-1");
    await page.getByRole("button", { name: "Page", exact: true }).click();
    await page.getByRole("region", { name: "Live cover letter preview" }).getByText("Cover letter body fixture.", { exact: true }).waitFor();

    await page.goto(app + "/career");
    await page.getByRole("button", { name: "New entry" }).click();
    await page.getByRole("combobox", { name: "Category", exact: true }).last().selectOption("skill");
    await page.getByRole("textbox", { name: "Title", exact: true }).fill("Accessibility");
    await page.getByRole("button", { name: "Save entry" }).click();
    await page.getByRole("heading", { name: "Accessibility" }).waitFor();
    await page.getByRole("button", { name: "Interview prep" }).click();
    await page.getByRole("button", { name: "New plan" }).click();
    await page.getByRole("textbox", { name: "Plan title" }).fill("Practice interview");
    await page.getByRole("checkbox", { name: "Review the job description" }).check();
    await page.getByRole("combobox", { name: "Question", exact: true }).selectOption({ index: 1 });
    await page.getByRole("button", { name: "Add question" }).click();
    await page.getByText(/Walk me through your background/).last().click();
    await page.getByRole("textbox", { name: "Situation", exact: true }).fill("A short project timeline.");
    await page.getByRole("button", { name: "Save plan" }).click();
    await page.getByRole("heading", { name: "Practice interview" }).waitFor();
    assert.equal(plans[0].data.answers[0].situation, "A short project timeline.");

    await page.goto(app + "/editor?id=101");
    await page.getByRole("button", { name: "Insert from career library" }).click();
    await page.getByRole("button", { name: /Accessibility Skill/ }).click();
    await page.getByRole("button", { name: "Insert selected entry" }).click();
    await page.getByRole("status").getByText("Saved", { exact: true }).first().waitFor();
    assert.ok(resumes.find(resume => resume.id === "101").data.skills.includes("Accessibility"));
    await page.getByRole("button", { name: "Writing assistant" }).click();
    await page.getByRole("checkbox", { name: /I agree to send/ }).check();
    await page.getByRole("button", { name: "Get suggestion" }).click();
    await page.getByRole("button", { name: "Apply to summary" }).click();
    await page.getByRole("status").getByText("Saved", { exact: true }).first().waitFor();
    assert.equal(resumes.find(resume => resume.id === "101").data.summary, "Reviewed writing suggestion.");

    await page.goto(app + "/settings");
    await page.getByRole("button", { name: "Preferences" }).click();
    await page.getByRole("combobox", { name: "Default paper size" }).selectOption("Letter");
    await page.getByRole("button", { name: "Save preferences" }).click();
    await page.getByText("Preferences saved.").waitFor();
    assert.equal(profile.preferences.paperSize, "Letter");
    await page.getByRole("button", { name: "Security" }).click();
    await page.getByText("Current session", { exact: true }).waitFor();
    await page.goto(app + "/forgot-password");
    await page.getByRole("textbox", { name: "Account email" }).fill("test@example.com");
    await page.getByRole("button", { name: "Request reset link" }).click();
    await page.getByRole("alert").getByText(/Email delivery is not configured/).waitFor();

    for (const [width, height] of [[1920, 1080], [1440, 900], [1280, 800], [768, 1024], [390, 844], [360, 800]]) {
      await page.setViewportSize({ width, height });
      for (const route of ["/applications", "/career", "/cover-letters", "/settings", "/forgot-password", "/privacy", "/terms"]) {
        await page.goto(app + route);
        await page.getByRole("heading", { level: 1 }).first().waitFor();
        assert.equal(await page.evaluate(() => {
          const main = document.querySelector("main");
          return main.scrollWidth <= main.clientWidth + 1;
        }), true, `Overflow at ${route} on ${width}`);
        if (process.env.WEBSY_SCREENSHOT_DIR && (width === 390 || width === 1440)) {
          await page.screenshot({ path: resolve(process.env.WEBSY_SCREENSHOT_DIR, `${route.slice(1)}-${width}.png`) });
        }
      }
    }
    assert.deepEqual(browserErrors, []);
    console.log("Editor, document exchange, sharing, history, career and account browser checks passed.");

    const guest = await browser.newPage({ colorScheme: "light", viewport: { width: 1440, height: 900 } });
    await guest.goto(app);
    await guest.getByRole("heading", { name: /All your experience/ }).waitFor();
    assert.equal(await guest.locator("html").getAttribute("data-websy-theme"), "light");
    await guest.evaluate(() => window.scrollTo({ top: 430, behavior: "instant" }));
    await guest.waitForFunction(() => Number(document.querySelector("#top")?.style.getPropertyValue("--p")) > .1);
    await guest.emulateMedia({ reducedMotion: "reduce" });
    await guest.waitForFunction(() => document.querySelector("#top")?.style.getPropertyValue("--p") === "1");
    for (const [width, height] of [[1920, 1080], [1440, 900], [1280, 800], [768, 1024], [390, 844], [360, 800]]) {
      await guest.setViewportSize({ width, height });
      for (const [route, heading] of [["/", /All your experience/], ["/login", /Welcome back/], ["/signup", /Start your resume/]]) {
        await guest.goto(app + route);
        await guest.getByRole("heading", { name: heading }).waitFor();
        assert.equal(await guest.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, `Guest overflow at ${route} on ${width}`);
      }
    }
    await guest.close();
    console.log("Guest routes and landing scroll motion passed at all six viewports.");
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
