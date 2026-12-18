import { Module } from '@nestjs/common';
import { LendersController } from './lenders.controller.js';
import { LendersRepository } from './lenders.repository.js';

@Module({
  controllers: [LendersController],
  providers: [LendersRepository],
  exports: [LendersRepository],
})
export class LendersModule {}
