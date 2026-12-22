import PDFDocument from 'pdfkit';

import type { ComparisonReport, ReportRow, ReportSection } from './comparison-report.js';

/**
 * Draws a ComparisonReport onto A4 pages and returns the PDF bytes.
 *
 * Layout only: every string comes from buildComparisonReport (already formatted
 * and tested). Uses PDFKit's built-in Helvetica, so no font files are needed;
 * those fonts cover Latin-1, which the report content is limited to.
 */

const PAGE = { margin: 40, width: 595.28, height: 841.89 }; // A4 in points
const CONTENT_WIDTH = PAGE.width - PAGE.margin * 2;
const BOTTOM = PAGE.height - PAGE.margin - 12; // leave room for the page footer
const LABEL_WIDTH = 170;
/** More lenders than this go into a second table, so columns never get too narrow. */
export const LENDERS_PER_TABLE = 4;
const ROW_HEIGHT = 13.5;
const HEADER_HEIGHT = 13;

const COLOR = {
  text: '#111827',
  muted: '#6b7280',
  brand: '#0f766e', // teal-700, the app's primary colour
  brandTint: '#e6f4f2',
  line: '#e5e7eb',
};
const FONT = { regular: 'Helvetica', bold: 'Helvetica-Bold' };

export interface RenderOptions {
  /** Compress page content. Tests turn it off so they can read the text back. */
  compress?: boolean;
}

export function renderReportPdf(
  report: ComparisonReport,
  { compress = true }: RenderOptions = {},
): Promise<Buffer> {
  const doc = new PDFDocument({
    size: 'A4',
    margin: PAGE.margin,
    compress,
    bufferPages: true, // keep pages in memory so "Page x of y" can be added at the end
    info: { Title: `${report.title}: ${report.subtitle}`, Author: 'Borrowing Power Calculator' },
  });

  // Collect the bytes as PDFKit produces them; resolve once the document ends.
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  drawHeader(doc, report);
  drawSummary(doc, report);
  drawClient(doc, report);
  for (const section of report.sections) drawSection(doc, report, section);
  drawSection(doc, report, report.rules);
  drawFootnotes(doc, report);
  drawPageNumbers(doc, report);

  doc.end();
  return done;
}

type Doc = InstanceType<typeof PDFDocument>;

/** Starts a new page if `height` more points won't fit. Returns true if it did. */
function ensureSpace(doc: Doc, height: number): boolean {
  if (doc.y + height <= BOTTOM) return false;
  doc.addPage();
  return true;
}

function drawHeader(doc: Doc, r: ComparisonReport) {
  doc.font(FONT.bold).fontSize(18).fillColor(COLOR.brand).text(r.title, PAGE.margin, PAGE.margin);
  doc.font(FONT.regular).fontSize(11).fillColor(COLOR.text).text(r.subtitle);
  doc.fontSize(9).fillColor(COLOR.muted).text(`Generated ${r.generatedAt}`);
  doc.moveDown(0.8);
}

function drawSummary(doc: Doc, r: ComparisonReport) {
  const top = doc.y;
  const textWidth = CONTENT_WIDTH - 24;
  // Measure first: a long list of tied lenders wraps onto several lines.
  const textHeight = doc
    .font(FONT.bold)
    .fontSize(14)
    .heightOfString(r.summary.text, { width: textWidth });
  const boxHeight = 26 + textHeight;
  doc.rect(PAGE.margin, top, CONTENT_WIDTH, boxHeight).fill(COLOR.brandTint);
  doc
    .font(FONT.regular)
    .fontSize(9)
    .fillColor(COLOR.brand)
    .text(r.summary.heading.toUpperCase(), PAGE.margin + 12, top + 9, { characterSpacing: 0.5 });
  doc
    .font(FONT.bold)
    .fontSize(14)
    .fillColor(COLOR.text)
    .text(r.summary.text, PAGE.margin + 12, doc.y, { width: textWidth });
  doc.x = PAGE.margin;
  doc.y = top + boxHeight;
  doc.moveDown(0.8);
}

function drawClient(doc: Doc, r: ComparisonReport) {
  sectionTitle(doc, 'Client details');
  // Two columns of label: value pairs.
  const colWidth = CONTENT_WIDTH / 2;
  const rows = Math.ceil(r.client.length / 2);
  const top = doc.y;
  r.client.forEach((c, i) => {
    const x = PAGE.margin + (i < rows ? 0 : colWidth);
    const y = top + (i % rows) * 13;
    doc.font(FONT.regular).fontSize(9).fillColor(COLOR.muted).text(c.label, x, y, { width: 120 });
    doc
      .fillColor(COLOR.text)
      .text(c.value, x + 120, y, { width: colWidth - 130, lineBreak: false, ellipsis: true });
  });
  doc.x = PAGE.margin;
  doc.y = top + rows * 13;
  doc.moveDown(0.6);
}

function sectionTitle(doc: Doc, title: string) {
  // Never leave a title alone at the bottom of a page: it needs its header and a row too.
  ensureSpace(doc, 16 + HEADER_HEIGHT + ROW_HEIGHT);
  doc.font(FONT.bold).fontSize(11).fillColor(COLOR.brand).text(title, PAGE.margin, doc.y);
  doc.moveDown(0.4);
}

/** One section of the per-lender table, split into tables of at most LENDERS_PER_TABLE. */
function drawSection(doc: Doc, r: ComparisonReport, section: ReportSection) {
  sectionTitle(doc, section.title);
  for (let start = 0; start < r.lenders.length; start += LENDERS_PER_TABLE) {
    const end = Math.min(start + LENDERS_PER_TABLE, r.lenders.length);
    // When lenders are split over several tables, every table uses the same column
    // width so the columns line up (a last table with one lender isn't one wide column).
    const columns = r.lenders.length > LENDERS_PER_TABLE ? LENDERS_PER_TABLE : end - start;
    const colWidth = (CONTENT_WIDTH - LABEL_WIDTH) / columns;
    const columnX = (i: number) => PAGE.margin + LABEL_WIDTH + (i - start) * colWidth;

    const header = () => {
      const y = doc.y;
      for (let i = start; i < end; i++) {
        const l = r.lenders[i];
        doc
          .font(FONT.bold)
          .fontSize(9)
          .fillColor(l.best ? COLOR.brand : COLOR.text)
          .text(l.best ? `${l.name} (best)` : l.name, columnX(i), y, {
            width: colWidth - 6,
            align: 'right',
            lineBreak: false,
            ellipsis: true,
          });
      }
      doc.y = y + HEADER_HEIGHT;
      rule(doc, COLOR.line);
    };

    // A header needs at least one row under it on the same page.
    ensureSpace(doc, HEADER_HEIGHT + ROW_HEIGHT);
    header();
    for (const row of section.rows) {
      // New page: repeat the column headings so the numbers stay readable.
      if (ensureSpace(doc, ROW_HEIGHT)) header();
      drawRow(doc, row, start, end, columnX, colWidth);
    }
    doc.moveDown(0.4);
  }
}

function drawRow(
  doc: Doc,
  row: ReportRow,
  start: number,
  end: number,
  columnX: (i: number) => number,
  colWidth: number,
) {
  const y = doc.y;
  const strong = row.kind === 'total' || row.kind === 'final';

  // Tint the cell of the limit that set the maximum (as the screen highlights it).
  for (let i = start; i < end; i++) {
    if (row.applied?.[i]) doc.rect(columnX(i), y - 2, colWidth, ROW_HEIGHT).fill(COLOR.brandTint);
  }
  if (row.kind === 'final') rule(doc, COLOR.text, y - 2);

  doc
    .font(strong ? FONT.bold : FONT.regular)
    .fontSize(9)
    .fillColor(COLOR.text)
    .text(row.label, PAGE.margin, y + 1.5, {
      width: LABEL_WIDTH - 8,
      lineBreak: false,
      ellipsis: true,
    });
  for (let i = start; i < end; i++) {
    doc
      .font(strong || row.applied?.[i] ? FONT.bold : FONT.regular)
      .fillColor(row.applied?.[i] ? COLOR.brand : COLOR.text)
      .text(row.values[i] ?? '', columnX(i), y + 1.5, {
        width: colWidth - 6,
        align: 'right',
        lineBreak: false,
        ellipsis: true,
      });
  }
  doc.y = y + ROW_HEIGHT;
  rule(doc, COLOR.line, doc.y - 2);
}

/** A thin horizontal line across the content width. */
function rule(doc: Doc, color: string, y = doc.y) {
  doc
    .moveTo(PAGE.margin, y)
    .lineTo(PAGE.margin + CONTENT_WIDTH, y)
    .lineWidth(0.5)
    .strokeColor(color)
    .stroke();
}

function drawFootnotes(doc: Doc, r: ComparisonReport) {
  // Measure the notes so they move to a new page together, and only if they don't fit.
  doc.font(FONT.regular).fontSize(8);
  const height = r.footnotes.reduce(
    (sum, note) => sum + doc.heightOfString(note, { width: CONTENT_WIDTH }) + 3,
    6,
  );
  ensureSpace(doc, height);
  doc.moveDown(0.5);
  for (const note of r.footnotes) {
    doc
      .font(FONT.regular)
      .fontSize(8)
      .fillColor(COLOR.muted)
      .text(note, PAGE.margin, doc.y, { width: CONTENT_WIDTH });
    doc.moveDown(0.3);
  }
}

/** "Borrowing power comparison · Page 1 of 2" at the foot of every page. */
function drawPageNumbers(doc: Doc, r: ComparisonReport) {
  const { start, count } = doc.bufferedPageRange();
  for (let i = start; i < start + count; i++) {
    doc.switchToPage(i);
    // Writing below the bottom margin would make PDFKit add a page; lift the margin first.
    const bottomMargin = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc
      .font(FONT.regular)
      .fontSize(8)
      .fillColor(COLOR.muted)
      .text(`${r.title} · Page ${i + 1} of ${count}`, PAGE.margin, PAGE.height - PAGE.margin, {
        width: CONTENT_WIDTH,
        align: 'center',
        lineBreak: false,
      });
    doc.page.margins.bottom = bottomMargin;
  }
}
