import { Module } from '@nestjs/common';
import { LendersRepository } from './lenders.repository.js';

@Module({
  providers: [LendersRepository],
  exports: [LendersRepository],
})
export class LendersModule {}
