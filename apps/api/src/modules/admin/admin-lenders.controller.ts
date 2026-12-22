import { Body, Controller, Get, HttpCode, Param, Post, Put, UseGuards } from '@nestjs/common';
import type { z } from 'zod';

import {
  LenderCreateSchema,
  LenderIdSchema,
  LenderUpdateSchema,
  type AdminLender,
} from '@bp/shared';

import { AdminTokenGuard } from '../../common/admin-token.guard.js';
import { AdminLendersService } from './admin-lenders.service.js';

type LenderCreateBody = z.output<typeof LenderCreateSchema>;
type LenderUpdateBody = z.output<typeof LenderUpdateSchema>;

/**
 * /api/admin: the lender rules screen.
 * Reading is open (the same rules are already public via /api/lenders);
 * every change needs the x-admin-token header (AdminTokenGuard).
 */
@Controller('admin')
export class AdminLendersController {
  constructor(private readonly admin: AdminLendersService) {}

  /** POST /api/admin/check: 204 if the token is right. Lets the screen check a token before editing. */
  @Post('check')
  @HttpCode(204)
  @UseGuards(AdminTokenGuard)
  check(): void {}

  /** Every lender, including retired ones. */
  @Get('lenders')
  list(): Promise<AdminLender[]> {
    return this.admin.list();
  }

  /** Add a lender. 409 if the id or name is taken. */
  @Post('lenders')
  @UseGuards(AdminTokenGuard)
  create(@Body({ schema: LenderCreateSchema }) body: LenderCreateBody): Promise<AdminLender> {
    const { id, ...data } = body;
    return this.admin.create(id, data);
  }

  /** Edit a lender's rules, or retire/reactivate it via isActive. 404 if it doesn't exist. */
  @Put('lenders/:id')
  @UseGuards(AdminTokenGuard)
  update(
    @Param('id', { schema: LenderIdSchema }) id: string,
    @Body({ schema: LenderUpdateSchema }) body: LenderUpdateBody,
  ): Promise<AdminLender> {
    return this.admin.update(id, body);
  }
}
