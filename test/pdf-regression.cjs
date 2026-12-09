const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const path = require('node:path')
const os = require('node:os')
const { once } = require('node:events')
const { spawn } = require('node:child_process')
const { createRequire } = require('node:module')
const { pathToFileURL } = require('node:url')
const fixturePackage = process.env.WEBSY_TEST_PACKAGE || process.env.WEBSY_BROWSER_PACKAGE
if (!fixturePackage) throw new Error('Set WEBSY_TEST_PACKAGE to your local browser fixture package directory.')
const temporary = createRequire(path.resolve(fixturePackage, 'package.json'))
const { chromium } = temporary('playwright-core')
const { PGlite } = temporary('@electric-sql/pglite')
const { PGLiteSocketServer } = temporary('@electric-sql/pglite-socket')
const root = path.resolve(__dirname, '../../websy-resume-api')
const browserPath = process.env.WEBSY_BROWSER_EXECUTABLE
const api = 'http://localhost:4000'
const app = 'http://127.0.0.1:4173'
const templates = ['Ditgar', 'Azurill', 'Bronzor', 'Chikorita', 'Ditto', 'Gengar', 'Glalie', 'Kakuna', 'Lapras', 'Leafish', 'Meowth', 'Onyx', 'Persian', 'Pikachu', 'Porygon', 'Rhyhorn', 'Scizor', 'Smeargle']
const artifactDir = process.env.WEBSY_PDF_ARTIFACTS || path.join(os.tmpdir(), 'websy-pdf-regression')
const smoke = process.argv.includes('--smoke')

function example(template, long) {
  return {
    personalInfo: { fullName: 'Zoë García — Résumé', jobTitle: 'Design & Recherche', email: 'zoe@example.com', phone: '+234 800 000 0100', location: 'São Paulo', website: 'https://example.com/portfolio' },
    summary: long ? 'Research in collaboration with design teams. '.repeat(85) + ' SummaryFinish' : '',
    experience: long ? Array.from({ length: 18 }, (_, i) => ({
      id: String(i), role: 'ExperienceMarker' + (100 + i), company: 'L’Équipe', startDate: '2018', endDate: '2024', current: false,
      description: 'Documented research and created accessible interactions with engineers. '.repeat(7) + ' ExperienceEnd' + (100 + i),
    })) : [],
    education: long ? [{ id: 'edu', degree: 'EducationMarker', school: 'Example School', startDate: '2011', endDate: '2015' }] : [],
    skills: long ? Array.from({ length: 64 }, (_, i) => 'SkillMarker' + (100 + i)) : [],
    design: { template, accentColor: long ? '#8a3c58' : '#2a6b51', typeface: long ? 'serif' : 'sans' },
  }
}

async function run() {
  assert.equal(await fetch(api + '/health').then(() => true, () => false), false, 'A test API is already running on port 4000')
  assert.ok((await fetch(app + '/pdf-renderer.html')).ok)
  await fs.mkdir(artifactDir, { recursive: true })
  const pdfjs = await import(pathToFileURL(temporary.resolve('pdfjs-dist/legacy/build/pdf.mjs')))
  const db = await PGlite.create()
  const migrations = path.join(root, 'prisma/migrations')
  for (const entry of (await fs.readdir(migrations, { withFileTypes: true })).filter(item => item.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
    await db.exec(await fs.readFile(path.join(migrations, entry.name, 'migration.sql'), 'utf8'))
  }
  const socket = new PGLiteSocketServer({ db, port: 45432, host: '127.0.0.1', maxConnections: 4 })
  await socket.start()
  let child, browser
  async function start(port, origin) {
    child = spawn(process.env.WEBSY_TEST_NODE || process.execPath, ['dist/src/index.js'], {
      cwd: root, windowsHide: true,
      env: { ...process.env, NODE_ENV: 'test', PORT: String(port), CLIENT_URL: app, PDF_CHROMIUM_EXECUTABLE: browserPath || '',
        PDF_RENDERER_ORIGIN: origin, DATABASE_URL: 'postgresql://postgres:fixture@127.0.0.1:45432/postgres', JWT_SECRET: 'temp-integration-fixture-signing-secret',
        EMAIL_API_KEY: '', AI_API_KEY: '', SESSION_COOKIE_ENABLED: 'false' },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    child.stdout.pipe(process.stdout)
    child.stderr.pipe(process.stderr)
    for (let i = 0; i < 240; i++) {
      if (await fetch('http://localhost:' + port + '/health').then(r => r.ok, () => false)) return
      if (child.exitCode !== null) break
      await new Promise(resolve => setTimeout(resolve, 100))
    }
    throw new Error('Local API did not start')
  }
  async function stop() {
    if (child?.exitCode == null && child) {
      const exit = once(child, 'exit')
      child.kill()
      await exit
    }
  }
  const post = (route, body, token, origin = api) => fetch(origin + route, {
    method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify(body),
  })
  async function json(result, expected) {
    const response = await result
    const value = await response.json()
    assert.equal(response.status, expected, JSON.stringify(value))
    return value
  }
  try {
    await start(4000, app)
    const people = []
    for (let i = 0; i < 7; i++) {
      people.push((await json(post('/api/auth/signup', {
        name: 'PDF Test User', username: 'pdf-tester-' + i, email: `pdf-test-${i}@example.com`, password: 'local-pdf-fixture-only',
      }), 201)).token)
    }
    let firstId
    for (const [index, template] of (smoke ? templates.slice(0, 1) : templates).entries()) {
      const token = people[Math.floor(index / 3)]
      for (const long of [false, true]) {
        const title = template + (long ? ' long résumé' : ' short résumé')
        const paperSize = long && index % 2 === 0 ? 'Letter' : 'A4'
        const data = example(template, long)
        if (smoke && !long) {
          data.summary = 'Product designer with experience in research, accessibility, and design systems.'
          data.experience = [{ id: 'role', role: 'Product Designer', company: 'Example Studio', startDate: '2022', endDate: '', current: true, description: 'Designed accessible onboarding tools with a cross-functional team.' }]
          data.education = [{ id: 'degree', degree: 'BA, Visual Communication', school: 'Example School', startDate: '2016', endDate: '2020' }]
          data.skills = ['User research', 'Design systems', 'Accessibility']
        }
        const { resume } = await json(post('/api/resumes', { title, template, data }, token), 201)
        if (index === 0 && !long) firstId = resume.id
        const exported = await post(`/api/resumes/${resume.id}/pdf`, { paperSize, filename: 'Zoë-García-Resume' }, token)
        assert.equal(exported.status, 200, exported.ok ? title : await exported.text())
        assert.equal(exported.headers.get('content-type').split(';')[0], 'application/pdf')
        assert.equal(exported.headers.get('cache-control'), 'private, no-store')
        assert.match(exported.headers.get('content-disposition'), /attachment/)
        const buffer = new Uint8Array(await exported.arrayBuffer())
        if (index === 0 && !long && !smoke) await fs.writeFile(artifactDir + '/ditgar-a4.pdf', buffer)
        assert.ok(/\/FontFile[23]?\s/.test(Buffer.from(buffer).toString('latin1')), title + ' embedded fonts')
        const loading = pdfjs.getDocument({ data: buffer.slice(), useSystemFonts: true })
        const pdf = await loading.promise
        assert.equal((await pdf.getMetadata()).info.Title, title)
        assert.ok(long ? pdf.numPages > 1 : pdf.numPages === 1, `${title}: ${pdf.numPages} pages`)
        let text = ''
        let portfolio = false
        let embedded = false
        for (let page = 1; page <= pdf.numPages; page++) {
          const sheet = await pdf.getPage(page)
          const viewport = sheet.getViewport({ scale: 1 })
          const [w, h] = paperSize === 'Letter' ? [612, 792] : [595.28, 841.89]
          assert.ok(Math.abs(viewport.width - w) < 2 && Math.abs(viewport.height - h) < 2, title + ' paper size')
          const content = await sheet.getTextContent()
          assert.ok(content.items.some(item => item.str?.trim()), title + ' blank page')
          text += ' ' + content.items.map(item => item.str).join(' ')
          portfolio ||= (await sheet.getAnnotations()).some(link => link.url === 'https://example.com/portfolio')
          await sheet.getOperatorList()
          embedded ||= Object.values(content.styles).some(style => style.fontFamily.includes('sans') || style.fontFamily.includes('serif'))
        }
        assert.match(text, /ZOË\s+GARCÍA/iu, title)
        assert.ok(portfolio && embedded, title + ' link and text font')
        if (long) {
          assert.match(text, /SummaryFinish/)
          for (let j = 100; j < 118; j++) assert.ok(text.includes('ExperienceEnd' + j), `${title} missing entry ${j}`)
          for (let j = 100; j < 164; j++) assert.ok(text.includes('SkillMarker' + j), `${title} missing skill ${j}`)
          assert.match(text, /EducationMarker/)
        }
        if (index === 2 && long) await fs.writeFile(artifactDir + '/bronzor-multipage-letter.pdf', buffer)
        await loading.destroy()
      }
      console.log(template, 'short and long passed')
    }
    const resource = `/api/resumes/${firstId}/pdf`
    await json(post(resource, {}), 401)
    await json(post(resource, {}, people[6]), 404)
    await json(post('/api/resumes/bad-id/pdf', {}, people[6]), 400)
    await json(post(resource, { paperSize: 'A3' }, people[6]), 400)
    await json(post(resource, { url: 'https://example.com' }, people[6]), 400)
    for (let i = 0; i < 4; i++) await json(post('/api/resumes/bad-id/pdf', {}, people[6]), 400)
    await json(post('/api/resumes/bad-id/pdf', {}, people[6]), 429)

    browser = await chromium.launch({ executablePath: browserPath })
    const page = await browser.newPage({ acceptDownloads: true, viewport: { width: 1440, height: 900 } })
    await page.addInitScript(token => localStorage.setItem('websy_resume_token', token), people[0])
    await page.goto(app + '/editor?id=' + firstId)
    await page.getByRole('textbox', { name: 'Resume title' }).fill('Latest edit for export')
    await page.locator('.resume-editor-preview').screenshot({ path: artifactDir + '/ditgar-live-preview.png' })
    await page.getByRole('button', { name: 'Download PDF', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Export resume' })
    await page.screenshot({ path: artifactDir + '/editor-export-dialog.png' })
    await page.route('**/api/resumes/*/pdf', route => route.fulfill({ status: 503, headers: { 'access-control-allow-origin': app }, json: { error: { message: 'Please retry the export.' } } }), { times: 1 })
    await dialog.getByRole('button', { name: 'Download PDF' }).click()
    await dialog.getByRole('alert').getByText('Please retry the export.').waitFor()
    const download = page.waitForEvent('download')
    await dialog.getByRole('button', { name: 'Retry download' }).click()
    const file = await download
    assert.match(file.suggestedFilename(), /Zoë-García/)
    await file.saveAs(artifactDir + '/editor-export.pdf')
    const editorPdf = pdfjs.getDocument({ data: new Uint8Array(await fs.readFile(artifactDir + '/editor-export.pdf')) })
    assert.equal((await (await editorPdf.promise).getMetadata()).info.Title, 'Latest edit for export')
    await editorPdf.destroy()

    await page.goto(app + '/dashboard')
    await page.getByRole('button', { name: 'Actions for Latest edit for export' }).click()
    await page.getByRole('button', { name: 'Download PDF' }).click()
    const popup = page.waitForEvent('popup')
    await page.getByRole('button', { name: 'Open to print' }).click()
    const printTab = await popup
    await printTab.waitForURL(url => url.protocol === 'blob:')
    await printTab.close()
    await page.getByRole('status').getByText(/PDF opened/).waitFor()
    await page.close()

    await stop()
    await start(4001, 'http://127.0.0.1:48999')
    const failure = await json(post(resource, {}, people[0], 'http://localhost:4001'), 503)
    assert.equal(failure.error.message, 'Could not generate your PDF. Please try again.')
    console.log(`PASS: ${smoke ? 'Populated one-page and long PDFs' : '36 real PDFs'}, ownership, validation, editor save-before-export and retry, dashboard print, renderer failure.`)
  } finally {
    if (browser) await browser.close()
    await stop()
    await socket.stop()
    await db.close()
  }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
