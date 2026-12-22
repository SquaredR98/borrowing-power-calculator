import { Injectable } from '@nestjs/common';

import type { ClientInput } from '@bp/shared';

import { buildComparisonReport } from '../../lib/report/comparison-report.js';
import { renderReportPdf } from '../../lib/report/pdf-renderer.js';
import { CalculatorService } from '../calculator/calculator.service.js';

export interface ReportFile {
  pdf: Buffer;
  filename: string;
}

/**
 * PDF export. Recalculates with the current lender rules (the same CalculatorService
 * as the screen and the assistant), then lays the results out as a PDF.
 */
@Injectable()
export class ReportsService {
  constructor(private readonly calculator: CalculatorService) {}

  async borrowingPower(input: ClientInput, name?: string, now = new Date()): Promise<ReportFile> {
    const comparison = await this.calculator.calculate(input);
    const report = buildComparisonReport({ input, comparison, name, generatedAt: now });
    return { pdf: await renderReportPdf(report), filename: reportFilename(name, now) };
  }
}

/**
 * "Nguyen family" → "borrowing-power-nguyen-family-2026-12-22.pdf".
 * Only a-z, 0-9 and dashes, so the name is safe inside the Content-Disposition header.
 */
export function reportFilename(name: string | undefined, now: Date): string {
  const slug = (name ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
  const date = now.toLocaleDateString('en-CA', { timeZone: 'Australia/Sydney' }); // YYYY-MM-DD
  return `borrowing-power${slug ? `-${slug}` : ''}-${date}.pdf`;
}
