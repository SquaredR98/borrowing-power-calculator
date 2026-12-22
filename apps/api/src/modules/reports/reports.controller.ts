import { Body, Controller, HttpCode, Post, StreamableFile } from '@nestjs/common';
import type { z } from 'zod';

import { ReportRequestSchema } from '@bp/shared';

import { ReportsService } from './reports.service.js';

type ReportBody = z.output<typeof ReportRequestSchema>;

/** /api/reports: downloadable documents built from the server's own calculation. */
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  /**
   * POST /api/reports/borrowing-power  { input, name? } → application/pdf (download).
   * POST rather than GET because the ten inputs are a body, like /api/calculate.
   */
  @Post('borrowing-power')
  @HttpCode(200)
  async borrowingPower(
    @Body({ schema: ReportRequestSchema }) body: ReportBody,
  ): Promise<StreamableFile> {
    const { pdf, filename } = await this.reports.borrowingPower(body.input, body.name);
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: `attachment; filename="${filename}"`,
      length: pdf.length,
    });
  }
}
