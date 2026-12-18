import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller.js';
import { LendersModule } from './lenders/lenders.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

/** Root module. Feature modules (calculator, lenders, scenarios, assistant) are imported here. */
@Module({
  imports: [PrismaModule, LendersModule],
  controllers: [HealthController],
})
export class AppModule {}
