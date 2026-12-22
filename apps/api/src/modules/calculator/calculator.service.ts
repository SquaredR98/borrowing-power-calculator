import { Injectable } from '@nestjs/common';

import type { BorrowingComparison, ClientInput } from '@bp/shared';

import { LendersRepository } from '../../data/repositories/lenders.repository.js';
import { compareLenders } from '../../lib/calculator/borrowing-power.js';

/**
 * Glue between the pure calculator and the database: loads the active
 * lenders, then runs the maths. The HTTP controller and the AI assistant's
 * tool both call this, so there is exactly one way to get a number.
 */
@Injectable()
export class CalculatorService {
  constructor(private readonly lenders: LendersRepository) {}

  async calculate(input: ClientInput): Promise<BorrowingComparison> {
    const lenders = await this.lenders.findActive();
    return compareLenders(input, lenders);
  }
}
