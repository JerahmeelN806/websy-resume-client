import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import ResumeDocument from './components/resume/ResumeDocument'
import LetterDocument from './components/resume/LetterDocument'
import { normaliseLetter } from './lib/coverLetter'
import { normaliseData } from './lib/normaliseResume'
import './pdf-renderer.css'

const root = createRoot(document.getElementById('root')!)
const paper = document.createElement('style')
document.head.append(paper)

// This entry receives saved data from Playwright, never from a URL.
Reflect.set(window, 'websyRenderPdfV1', async ({ title, template, data, paperSize, kind }: {
  title: string; template: string; data: unknown; paperSize: 'A4' | 'Letter'; kind?: 'cover-letter'
}) => {
  document.title = title
  const resume = kind === 'cover-letter' ? null : normaliseData(data, template)
  paper.textContent = `@page { size: ${paperSize === 'Letter' ? 'Letter' : 'A4'}; margin: ${resume ? resume.design.pageMargin ?? 12 : 16}mm; }`
  flushSync(() => root.render(
    resume ? <main className="resume-editor">
      <div className="resume-editor-preview"><ResumeDocument data={resume} /></div>
    </main> : <main className="letter-print"><LetterDocument data={normaliseLetter(data)} /></main>,
  ))
  // Force the print layout before waiting for its in-use fonts.
  document.body.getBoundingClientRect()
  await document.fonts.ready
})
Reflect.set(window, 'websySupportsCoverLetterPdf', true)
