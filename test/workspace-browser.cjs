const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");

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
  page.on("pageerror", error => console.error(error));
  await page.addInitScript(() => localStorage.setItem("websy_resume_token", "browser-fixture-session"));
  let rejectNextList = true;
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url());
    assert.equal(url.origin, api, "Build the client using the test API origin.");
    const method = route.request().method();
    const respond = (json, status = 200) => route.fulfill({ status, json, headers: { "access-control-allow-origin": app } });
    if (url.pathname === "/api/auth/me") return respond({ user: { name: "Test User", email: "test@example.com" } });
    if (url.pathname === "/api/resumes") {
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
    if (method === "PATCH") Object.assign(resume, route.request().postDataJSON());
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
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
