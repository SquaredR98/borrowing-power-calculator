import { Global, Module } from '@nestjs/common';

import { PrismaService } from './prisma/prisma.service.js';
import { LendersRepository } from './repositories/lenders.repository.js';
import { ScenariosRepository } from './repositories/scenarios.repository.js';

/**
 * The data layer: the only code that talks to the database.
 * Global, so any feature module can inject a repository without importing this module.
 * Feature modules never use PrismaService directly; they go through a repository.
 */
@Global()
@Module({
  providers: [PrismaService, LendersRepository, ScenariosRepository],
  exports: [LendersRepository, ScenariosRepository],
})
export class DataModule {}
