import { Module } from '@nestjs/common';

import { LendersController } from './lenders.controller.js';

/** GET /api/lenders. LendersRepository comes from the global DataModule. */
@Module({
  controllers: [LendersController],
})
export class LendersModule {}
