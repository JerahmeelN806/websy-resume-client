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
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url());
    assert.equal(url.origin, api, "Build the client using the test API origin.");
    const method = route.request().method();
    const respond = (json, status = 200) => route.fulfill({ status, json, headers: { "access-control-allow-origin": app } });
    if (url.pathname === "/api/auth/me") return respond({ user: { name: "Test User", email: "test@example.com" } });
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
    review = await upload({ ...json, mimeType: "application/json" });
    await review.getByRole("textbox", { name: "Full name" }).fill("Reviewed Candidate");
    await review.getByRole("button", { name: "Save and open" }).click();
    await page.waitForURL(/editor\?id=100$/);
    assert.equal(resumes.find(resume => resume.id === "100").data.personalInfo.fullName, "Reviewed Candidate");
    assert.deepEqual(browserErrors, []);
    console.log("Editor and document browser checks passed for autosave, sections, undo and redo, templates, zoom, offline recovery, imports and downloads.");
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
