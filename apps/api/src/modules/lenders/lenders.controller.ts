import { Controller, Get } from '@nestjs/common';

import type { LenderRules } from '@bp/shared';

import { LendersRepository } from '../../data/repositories/lenders.repository.js';

@Controller('lenders')
export class LendersController {
  constructor(private readonly lenders: LendersRepository) {}

  /** GET /api/lenders: the active lenders and their rules (shown in the UI's breakdown). */
  @Get()
  findActive(): Promise<LenderRules[]> {
    return this.lenders.findActive();
  }
}
