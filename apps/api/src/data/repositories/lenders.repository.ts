import { Injectable } from '@nestjs/common';

import type { AdminLender, LenderRules } from '@bp/shared';

import { Prisma } from '../generated/prisma/client.js';
import { toAdminLender, toLenderRules } from '../mappers/lender.mapper.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** The editable fields of a lender row (numbers in, Decimals stored). */
export interface LenderData {
  name: string;
  interestRatePct: number;
  assessmentBufferPct: number;
  rentalIncomeSharePct: number;
  creditCardCommitmentPct: number;
  minLivingExpensesSingle: number;
  minLivingExpensesCouple: number;
  minLivingExpensesPerDependant: number;
  maxDebtToIncome: number;
  isActive: boolean;
  sortOrder: number;
}

/** Another lender already uses this id or name (both are unique). */
export class DuplicateLenderError extends Error {
  constructor(readonly field: 'id' | 'name') {
    super(`A lender with this ${field} already exists`);
  }
}

/** Reads and writes lender rules. The only place that queries the lenders table. */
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

  /** Every lender, including retired ones, for the admin screen. */
  async findAll(): Promise<AdminLender[]> {
    const rows = await this.prisma.lender.findMany({
      orderBy: [{ isActive: 'desc' }, { sortOrder: 'asc' }, { name: 'asc' }],
    });
    return rows.map(toAdminLender);
  }

  /** Throws DuplicateLenderError if the id or name is taken. */
  async create(id: string, data: LenderData): Promise<AdminLender> {
    try {
      return toAdminLender(await this.prisma.lender.create({ data: { id, ...data } }));
    } catch (e) {
      if (isDuplicate(e)) throw new DuplicateLenderError(await this.takenField(id));
      throw e;
    }
  }

  /** Returns null if no lender has this id; throws DuplicateLenderError if the name is taken. */
  async update(id: string, data: LenderData): Promise<AdminLender | null> {
    try {
      return toAdminLender(await this.prisma.lender.update({ where: { id }, data }));
    } catch (e) {
      if (isNotFound(e)) return null;
      if (isDuplicate(e)) throw new DuplicateLenderError('name');
      throw e;
    }
  }

  /** After a unique-constraint error: was it the id or the name? */
  private async takenField(id: string): Promise<'id' | 'name'> {
    return (await this.prisma.lender.findUnique({ where: { id } })) ? 'id' : 'name';
  }
}

/** Prisma's "unique constraint failed" error. */
function isDuplicate(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}

/** Prisma's "record to update not found" error. */
function isNotFound(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025';
}
