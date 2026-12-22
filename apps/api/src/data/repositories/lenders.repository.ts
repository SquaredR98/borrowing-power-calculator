import { Injectable } from '@nestjs/common';

import type { LenderRules } from '@bp/shared';

import { toLenderRules } from '../mappers/lender.mapper.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Reads lender rules from the database. The only place that queries the Lender table. */
@Injectable()
export class LendersRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Lenders used in calculations, in display order. */
  async findActive(): Promise<LenderRules[]> {
    const rows = await this.prisma.lender.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return rows.map(toLenderRules);
  }
}
