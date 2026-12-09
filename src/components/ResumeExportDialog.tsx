import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Download, LoaderCircle, Printer, X } from 'lucide-react'
import { requestDocumentPdf } from '../lib/api'
import type { ResumeData } from '../types/resume'
import type { LetterData } from '../lib/coverLetter'
import './resumeExport.css'

type Props = {
  resumeId: string; name: string; onClose: () => void
  initialPaperSize?: 'A4' | 'Letter'
  beforeExport?: () => Promise<void>
  editable?: { title: string; data: ResumeData }
  letter?: LetterData
}

function filenameFor(raw: string) {
  const stem = Array.from(raw.trim().normalize('NFC').replace(/\.pdf$/i, '').replace(/[^\p{L}\p{N}\p{M}_-]+/gu, '-').replace(/^[-_]+|[-_]+$/g, '')).slice(0, 100).join('')
  return `${!stem || /^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])$/i.test(stem) ? 'Resume' : stem}.pdf`
}

function deliverFile(file: Blob, filename: string, printTab?: Window) {
  const url = URL.createObjectURL(file)
  if (printTab) {
    try {
      if (printTab.closed) throw new Error('The print tab was closed. Please try again.')
      printTab.location.replace(url)
    } catch (error) {
      URL.revokeObjectURL(url)
      throw error
    }
    const check = window.setInterval(() => {
      if (printTab.closed) {
        window.clearInterval(check)
        URL.revokeObjectURL(url)
      }
    }, 2000)
    return
  }
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export default function ResumeExportDialog({ resumeId, name, onClose, beforeExport, initialPaperSize = 'A4', editable, letter }: Props) {
  const [filename, setFilename] = useState(() => filenameFor(letter ? name || 'Cover-letter' : name ? `${name}-Resume` : 'Resume'))
  const [paperSize, setPaperSize] = useState(initialPaperSize)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const request = useRef<AbortController | null>(null)
  const labelId = useId()

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => {
      request.current?.abort()
      element?.close()
    }
  }, [])

  function close() {
    request.current?.abort()
    dialog.current?.close()
    onClose()
  }

  async function run(action: 'download' | 'print' | 'json' | 'docx') {
    if (request.current || !dialog.current?.querySelector('form')?.reportValidity()) return
    let printTab: Window | undefined
    setError('')
    setStatus('')
    if (action === 'print') {
      printTab = window.open('', '_blank') ?? undefined
      if (!printTab) { setError('Allow pop-ups to open the print preview, or download the PDF.'); return }
      printTab.opener = null
      printTab.document.title = 'Preparing resume'
      printTab.document.body.textContent = 'Preparing your PDF…'
    }
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    try {
      const safeName = filenameFor(filename)
      if (action === 'json' && editable) {
        const { serialiseResume } = await import('../lib/resumeExchange')
        controller.signal.throwIfAborted()
        const file = new Blob([serialiseResume(editable.title, editable.data)], { type: 'application/json' })
        deliverFile(file, safeName.replace(/\.pdf$/i, '.json'))
        setStatus('JSON download started.')
        return
      }
      if (action === 'docx' && (editable || letter)) {
        const { exportDocx, exportCoverLetterDocx } = await import('../lib/docxExchange')
        controller.signal.throwIfAborted()
        const file = letter
          ? exportCoverLetterDocx(letter, paperSize)
          : exportDocx({ ...editable!.data, design: { ...editable!.data.design, paperSize } })
        deliverFile(file, safeName.replace(/\.pdf$/i, '.docx'))
        setStatus('Word download started.')
        return
      }
      if (beforeExport) {
        setStatus('Saving your changes…')
        await beforeExport()
        controller.signal.throwIfAborted()
      }
      setStatus('Generating your PDF…')
      const pdf = await requestDocumentPdf(letter ? 'cover-letters' : 'resumes', resumeId, paperSize, safeName, AbortSignal.any([controller.signal, AbortSignal.timeout(32_000)]))
      controller.signal.throwIfAborted()
      deliverFile(pdf, safeName, printTab)
      setStatus(action === 'print' ? 'PDF opened. Use the print button in the PDF viewer.' : 'PDF download started.')
    } catch (problem) {
      printTab?.close()
      if (!controller.signal.aborted) {
        setStatus('')
        setError(problem instanceof Error && problem.name === 'TimeoutError'
          ? 'PDF export timed out. Please try again.'
          : problem instanceof Error ? problem.message : 'Could not generate the file. Please try again.')
      }
    } finally {
      request.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void run('download')
  }

  return <dialog ref={dialog} className="websy-public we-dialog" aria-labelledby={labelId} onCancel={(event) => { event.preventDefault(); close() }}>
    <header>
      <h2 id={labelId}>{letter ? 'Export cover letter' : 'Export resume'}</h2>
      <button className="websy-icon-button" type="button" aria-label="Close export dialog" onClick={close}><X size={18} /></button>
    </header>
    <p>Choose a filename and paper size for your PDF.</p>
    <form onSubmit={submit} aria-busy={busy}>
      <label>Filename<input value={filename} onChange={(event) => setFilename(event.target.value)} required maxLength={180} disabled={busy} /></label>
      <label>Paper size
        <select value={paperSize} onChange={(event) => setPaperSize(event.target.value === 'Letter' ? 'Letter' : 'A4')} disabled={busy}>
          <option value="A4">A4 · 210 × 297 mm</option>
          <option value="Letter">US Letter · 8.5 × 11 in</option>
        </select>
      </label>
      <div className="we-notice">
        {error && <p role="alert">{error}</p>}
        <p role="status">{status}</p>
      </div>
      <footer>
        <button className="we-secondary" type="button" disabled={busy} onClick={() => void run('print')}><Printer size={16} />Open to print</button>
        <button className="websy-button" type="submit" disabled={busy}>
          {busy ? <LoaderCircle size={16} className="we-spinner" /> : <Download size={16} />}
          {busy ? 'Preparing PDF…' : error ? 'Retry download' : 'Download PDF'}
        </button>
      </footer>
      {(editable || letter) && <div className="we-alternatives">
        <button className="we-secondary" type="button" disabled={busy} onClick={() => void run('docx')}><Download size={15} /> Download Word</button>
        {editable && <button className="we-secondary" type="button" disabled={busy} onClick={() => void run('json')}><Download size={15} /> Download JSON</button>}
        <p>Word uses an editable single-column layout with your headings, colours and typography settings.{editable && ' JSON includes all editable content, including hidden sections.'}</p>
      </div>}
    </form>
  </dialog>
}
