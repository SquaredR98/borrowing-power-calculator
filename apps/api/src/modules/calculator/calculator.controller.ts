import { Body, Controller, HttpCode, Post } from '@nestjs/common';

import { ClientInputSchema, type BorrowingComparison, type ClientInput } from '@bp/shared';

import { CalculatorService } from './calculator.service.js';

@Controller('calculate')
export class CalculatorController {
  constructor(private readonly calculator: CalculatorService) {}

  /** POST /api/calculate: client details in, per-lender comparison out. */
  @Post()
  @HttpCode(200) // a calculation creates nothing, so 200 rather than 201
  calculate(@Body({ schema: ClientInputSchema }) input: ClientInput): Promise<BorrowingComparison> {
    return this.calculator.calculate(input);
  }
}
