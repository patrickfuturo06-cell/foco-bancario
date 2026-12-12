export async function readPages(file: File): Promise<string[]> {
  if (file.size > 20 * 1024 * 1024) throw Error("Selecione um arquivo de até 20 MB.");
  let pages: string[] = [];
  if (/\.txt$/i.test(file.name)) {
    pages = (await file.text()).split("\f");
  } else if (/\.pdf$/i.test(file.name)) {
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();
    const task = pdf.getDocument({ data: await file.arrayBuffer() });
    try {
      const doc = await task.promise;
      if (doc.numPages > 400) throw Error("Divida o PDF em partes de até 400 páginas.");
      for (let n = 1; n <= doc.numPages; n++) {
        const page = await doc.getPage(n);
        const text = await page.getTextContent();
        pages.push(
          text.items
            .map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : " ") : ""))
            .join("")
            .trim(),
        );
        page.cleanup();
      }
    } finally {
      await task.destroy();
    }
  } else throw Error("Escolha um PDF ou TXT.");
  if (!pages.some((p) => p.trim()))
    throw Error("Sem texto selecionável. Use um PDF com texto, um TXT ou transcreva o trecho.");
  if (pages.length > 400 || pages.reduce((size, p) => size + p.length, 0) > 1_500_000)
    throw Error("Divida o arquivo em partes menores.");
  return pages;
}
