import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';

import type { AdminLender } from '@bp/shared';

import {
  DuplicateLenderError,
  LendersRepository,
  type LenderData,
} from '../../data/repositories/lenders.repository.js';

/**
 * Managing lender rules. Changes take effect on the next calculation:
 * CalculatorService reads the active lenders from the database every time.
 * There is no delete: a lender is retired (isActive = false) so its history stays readable.
 */
@Injectable()
export class AdminLendersService {
  constructor(private readonly lenders: LendersRepository) {}

  list(): Promise<AdminLender[]> {
    return this.lenders.findAll();
  }

  async create(id: string, data: LenderData): Promise<AdminLender> {
    try {
      return await this.lenders.create(id, data);
    } catch (e) {
      throw toHttpError(e);
    }
  }

  async update(id: string, data: LenderData): Promise<AdminLender> {
    let lender: AdminLender | null;
    try {
      lender = await this.lenders.update(id, data);
    } catch (e) {
      throw toHttpError(e);
    }
    if (!lender) throw new NotFoundException('Lender not found');
    return lender;
  }
}

/** A duplicate id or name → 409 Conflict, with the field so the form can show it. */
function toHttpError(e: unknown): unknown {
  if (e instanceof DuplicateLenderError) {
    return new ConflictException({
      statusCode: 409,
      message: e.message,
      errors: [{ path: e.field, message: e.message }],
    });
  }
  return e;
}
