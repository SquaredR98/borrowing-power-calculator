import { Module } from '@nestjs/common';

import { AdminLendersController } from './admin-lenders.controller.js';
import { AdminLendersService } from './admin-lenders.service.js';

/** /api/admin: edit lender rules (stretch goal). LendersRepository comes from the global DataModule. */
@Module({
  controllers: [AdminLendersController],
  providers: [AdminLendersService],
})
export class AdminModule {}
