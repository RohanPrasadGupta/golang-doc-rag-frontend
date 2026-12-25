const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN_X = 56;
const MARGIN_TOP = 64;
const MARGIN_BOTTOM = 56;
const FONT_SIZE = 11;
const LINE_HEIGHT = 16;
const MAX_TEXT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;

function toPdfText(value: string): string {
  return value
    .replace(/\r\n/g, "\n")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u00A0/g, " ")
    .replace(/[^\n\t\x20-\x7E\xA0-\xFF]/g, "?");
}

function escapePdfText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function measureWidth(text: string, font: string): number {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return text.length * FONT_SIZE * 0.5;
  context.font = font;
  return context.measureText(text).width;
}

function wrapParagraph(paragraph: string, font: string): string[] {
  if (!paragraph) return [""];
  const words = paragraph.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (measureWidth(next, font) <= MAX_TEXT_WIDTH) {
      current = next;
      continue;
    }
    if (current) lines.push(current);
    if (measureWidth(word, font) <= MAX_TEXT_WIDTH) {
      current = word;
      continue;
    }
    let chunk = "";
    for (const char of word) {
      const candidate = chunk + char;
      if (chunk && measureWidth(candidate, font) > MAX_TEXT_WIDTH) {
        lines.push(chunk);
        chunk = char;
      } else {
        chunk = candidate;
      }
    }
    current = chunk;
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [""];
}

function wrapDraft(text: string, font: string): string[] {
  const lines: string[] = [];
  for (const paragraph of toPdfText(text).split("\n")) {
    lines.push(...wrapParagraph(paragraph, font));
  }
  return lines;
}

function pageContent(lines: string[]): string {
  const commands = ["BT", `/F1 ${FONT_SIZE} Tf`, `${LINE_HEIGHT} TL`];
  let y = PAGE_HEIGHT - MARGIN_TOP;
  for (const line of lines) {
    commands.push(`1 0 0 1 ${MARGIN_X.toFixed(2)} ${y.toFixed(2)} Tm`);
    commands.push(`(${escapePdfText(line)}) Tj`);
    y -= LINE_HEIGHT;
  }
  commands.push("ET");
  return commands.join("\n");
}

function buildPdf(pages: string[]): Blob {
  const objects: string[] = [];
  const add = (body: string) => {
    objects.push(body);
    return objects.length;
  };

  const fontId = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const pageIds: number[] = [];
  const contentIds: number[] = [];

  for (const page of pages) {
    const stream = pageContent(page.split("\n"));
    contentIds.push(
      add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`),
    );
  }

  const pagesId = objects.length + pages.length + 1;
  for (let index = 0; index < pages.length; index += 1) {
    pageIds.push(
      add(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Contents ${contentIds[index]} 0 R /Resources << /Font << /F1 ${fontId} 0 R >> >> >>`,
      ),
    );
  }

  const actualPagesId = add(
    `<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] >>`,
  );
  const catalogId = add(`<< /Type /Catalog /Pages ${actualPagesId} 0 R >>`);

  let offset = 0;
  const chunks = ["%PDF-1.4\n"];
  offset += chunks[0].length;
  const offsets = [0];
  objects.forEach((body, index) => {
    const object = `${index + 1} 0 obj\n${body}\nendobj\n`;
    offsets.push(offset);
    chunks.push(object);
    offset += object.length;
  });

  const xrefStart = offset;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let index = 1; index <= objects.length; index += 1) {
    xref += `${String(offsets[index]).padStart(10, "0")} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  chunks.push(xref, trailer);
  return new Blob(chunks, { type: "application/pdf" });
}

export function buildWriterPdf(text: string): Blob {
  const font = `${FONT_SIZE}px Helvetica, Arial, sans-serif`;
  const lines = wrapDraft(text.trim(), font);
  const linesPerPage = Math.max(
    1,
    Math.floor((PAGE_HEIGHT - MARGIN_TOP - MARGIN_BOTTOM) / LINE_HEIGHT),
  );
  const pages: string[] = [];
  for (let index = 0; index < lines.length; index += linesPerPage) {
    pages.push(lines.slice(index, index + linesPerPage).join("\n"));
  }
  if (pages.length === 0) pages.push("");
  return buildPdf(pages);
}

export function writerPdfFilename(documentType: string): string {
  const slug = documentType.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return `${slug || "writer"}-draft.pdf`;
}
