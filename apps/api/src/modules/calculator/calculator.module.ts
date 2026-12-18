import { Module } from '@nestjs/common';

import { CalculatorController } from './calculator.controller.js';
import { CalculatorService } from './calculator.service.js';

/** POST /api/calculate. Exports CalculatorService for scenarios and the assistant. */
@Module({
  controllers: [CalculatorController],
  providers: [CalculatorService],
  exports: [CalculatorService],
})
export class CalculatorModule {}
