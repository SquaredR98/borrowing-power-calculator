import { ClientInputSchema, type LenderRules } from '@bp/shared';

import { REFERENCE_LENDERS } from '../../data/seed/reference-lenders.js';
import { compareLenders } from '../calculator/borrowing-power.js';
import { buildComparisonReport } from './comparison-report.js';
import { renderReportPdf } from './pdf-renderer.js';

/** Reference case 2 from the brief. */
const CASE_2 = ClientInputSchema.parse({
  applicantType: 'couple',
  dependants: 2,
  netMonthlyIncome: 12_800,
  grossAnnualIncome: 160_000,
  rentalMonthlyIncome: 2400,
  declaredMonthlyExpenses: 4500,
  existingMonthlyRepayments: 650,
  existingLoanBalances: 25_000,
  creditCardLimits: 15_000,
  loanTermYears: 30,
});

function reportFor(lenders: LenderRules[] = REFERENCE_LENDERS) {
  return buildComparisonReport({
    input: CASE_2,
    comparison: compareLenders(CASE_2, lenders),
    name: 'Nguyen family',
    generatedAt: new Date('2026-12-22T03:30:00Z'),
  });
}

/**
 * Reads the text back out of an uncompressed PDF. PDFKit writes each line as
 * `[<hex> kerning <hex> …] TJ`; the hex is the text in the font's Latin-1 encoding.
 */
function pdfText(pdf: Buffer): string[] {
  const source = pdf.toString('latin1');
  return [...source.matchAll(/\[([^\]]*)\]\s*TJ/g)].map((m) =>
    [...m[1].matchAll(/<([0-9a-fA-F]*)>/g)]
      .map((h) => Buffer.from(h[1], 'hex').toString('latin1'))
      .join(''),
  );
}

const pageCount = (pdf: Buffer) => pdf.toString('latin1').match(/\/Type \/Page\b/g)?.length ?? 0;

describe('renderReportPdf', () => {
  it('produces a complete PDF file', async () => {
    const pdf = await renderReportPdf(reportFor());
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.subarray(-6).toString()).toContain('%%EOF');
  });

  it("prints the calculator's figures, not anything of its own", async () => {
    const text = pdfText(await renderReportPdf(reportFor(), { compress: false }));
    expect(text).toContain('Lender A and Lender C: $935,000');
    expect(text).toContain('Nguyen family');
    expect(text).toContain('Generated 22 Dec 2026, 2:30 pm AEDT');
    expect(text).toContain('Lender C (best)');
    for (const figure of ['$926,000', '$5,660.01', '$5,486.52', '$5,781.30', '6×']) {
      expect(text).toContain(figure);
    }
  });

  it("fits the brief's three lenders on one A4 page", async () => {
    const pdf = await renderReportPdf(reportFor(), { compress: false });
    expect(pageCount(pdf)).toBe(1);
    expect(pdfText(pdf)).toContain('Borrowing power comparison · Page 1 of 1');
  });

  it('splits many lenders into tables of four and numbers every page', async () => {
    const many = [
      ...REFERENCE_LENDERS,
      ...'DEFGHI'.split('').map((c, i) => ({
        ...REFERENCE_LENDERS[i % 3],
        id: `lender-${c.toLowerCase()}`,
        name: `Lender ${c}`,
      })),
    ];
    const pdf = await renderReportPdf(reportFor(many), { compress: false });
    const text = pdfText(pdf);
    const pages = pageCount(pdf);

    expect(pages).toBeGreaterThan(1);
    expect(text).toContain(`Borrowing power comparison · Page ${pages} of ${pages}`);
    expect(text).toContain('Lender I (best)');
    // Every table repeats its headings, so each lender appears once per section at least.
    expect(text.filter((t) => t === 'Lender E').length).toBeGreaterThanOrEqual(5);
  });

  it('compresses by default', async () => {
    const compressed = await renderReportPdf(reportFor());
    const plain = await renderReportPdf(reportFor(), { compress: false });
    expect(compressed.length).toBeLessThan(plain.length);
  });
});
