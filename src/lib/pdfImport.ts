import { getDocument, GlobalWorkerOptions, PasswordResponses } from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = worker;

export async function extractPdfText(data: Uint8Array, signal: AbortSignal) {
  const signature = new TextDecoder().decode(data.subarray(0, 8));
  if (!/^%PDF-\d\.\d/.test(signature)) throw new Error("This file does not have a valid PDF signature.");
  const task = getDocument({ data, stopAtErrors: true, useWorkerFetch: false, disableFontFace: true, useSystemFonts: false, enableXfa: false });
  const interrupt = () => { void task.destroy().catch(() => {}); };
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(15_000)]);
  let encrypted = false;
  task.onPassword = (_update: (password: string) => void, reason: number) => {
    encrypted = reason === PasswordResponses.NEED_PASSWORD || reason === PasswordResponses.INCORRECT_PASSWORD;
    interrupt();
  };
  deadline.addEventListener("abort", interrupt, { once: true });
  try {
    deadline.throwIfAborted();
    const pdf = await task.promise;
    if (pdf.numPages > 60) throw new Error("Choose a PDF of 60 pages or fewer.");
    const parts: string[] = [];
    let count = 0;
    for (let number = 1; number <= pdf.numPages; number++) {
      deadline.throwIfAborted();
      const page = await pdf.getPage(number);
      const content = await page.getTextContent();
      let previousY: number | undefined;
      const pageText = content.items.map(item => {
        if (!("str" in item)) return "";
        const y = item.transform[5];
        const prefix = previousY !== undefined && Math.abs(y - previousY) > 3 ? "\n" : "";
        previousY = item.hasEOL ? undefined : y;
        return prefix + item.str + (item.hasEOL ? "\n" : "");
      }).join("");
      count += pageText.length;
      if (count > 150_000) throw new Error("The PDF contains too much text for one resume.");
      parts.push(pageText);
      page.cleanup();
    }
    const result = parts.join("\n").trim();
    if (!result) throw new Error("This PDF has no selectable text. Choose a text-based PDF or export it as Word first.");
    return result;
  } catch (error) {
    if (encrypted) throw new Error("Unlock the PDF before importing it.");
    if (deadline.aborted && !signal.aborted) throw new Error("PDF reading timed out. Try a shorter document.");
    throw error;
  } finally {
    deadline.removeEventListener("abort", interrupt);
    await task.destroy().catch(() => {});
  }
}
