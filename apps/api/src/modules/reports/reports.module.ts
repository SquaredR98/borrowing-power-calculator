import { Module } from '@nestjs/common';

import { CalculatorModule } from '../calculator/calculator.module.js';
import { ReportsController } from './reports.controller.js';
import { ReportsService } from './reports.service.js';

/** POST /api/reports/borrowing-power: the comparison as a PDF (stretch goal). */
@Module({
  imports: [CalculatorModule],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
