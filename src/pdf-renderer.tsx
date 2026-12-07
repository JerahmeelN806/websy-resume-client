import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import ResumeDocument from './components/resume/ResumeDocument'
import { normaliseData } from './lib/normaliseResume'
import './pdf-renderer.css'

const root = createRoot(document.getElementById('root')!)
const paper = document.createElement('style')
document.head.append(paper)

// This entry receives saved data from Playwright, never from a URL.
Reflect.set(window, 'websyRenderPdfV1', async ({ title, template, data, paperSize }: {
  title: string; template: string; data: unknown; paperSize: 'A4' | 'Letter'
}) => {
  document.title = title
  paper.textContent = paperSize === 'Letter' ? '@page { size: Letter; margin: 12mm; }' : ''
  flushSync(() => root.render(
    <main className="resume-editor">
      <div className="resume-editor-preview"><ResumeDocument data={normaliseData(data, template)} /></div>
    </main>,
  ))
  // Force the print layout before waiting for its in-use fonts.
  document.body.getBoundingClientRect()
  await document.fonts.ready
})
