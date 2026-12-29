export const maxGuide = 40000;
function checkSize(text: string) {
  if (text.length > maxGuide)
    throw Error("Paste the most relevant 40,000 characters of your guide.");
  return text;
}
export async function readGuide(file: File) {
  if (file.size > 10 * 1024 * 1024) throw Error("Choose a file under 10 MB.");
  if (/\.(txt|md)$/i.test(file.name)) {
    const text = await file.text();
    if (!text.trim() || text.includes("\0"))
      throw Error("Choose a readable UTF-8 text file.");
    return checkSize(text);
  }
  if (!/\.pdf$/i.test(file.name))
    throw Error("Choose a PDF, TXT or Markdown file.");
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = "/_pdf/pdf.worker.min.mjs";
  const task = pdf.getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
    useSystemFonts: true,
  });
  try {
    const doc = await task.promise.catch(() => {
      throw Error(
        "Couldn’t open this PDF. Check for a password or paste the text instead.",
      );
    });
    if (doc.numPages > 50)
      throw Error(
        "Use a PDF with up to 50 pages or paste the relevant sections.",
      );
    let text = "";
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const part = content.items
        .map((item) =>
          "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "",
        )
        .join("")
        .trim();
      text = checkSize((text + "\n" + part).trim());
      page.cleanup();
    }
    if (!text)
      throw Error(
        "This PDF has no selectable text. Paste the text from the scan instead.",
      );
    return text;
  } finally {
    await task.destroy();
  }
}
