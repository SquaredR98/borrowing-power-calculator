import { Module } from '@nestjs/common';
import { CalculatorModule } from './calculator/calculator.module.js';
import { HealthController } from './health/health.controller.js';
import { LendersModule } from './lenders/lenders.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

/** Root module: wires the feature modules together. */
@Module({
  imports: [PrismaModule, LendersModule, CalculatorModule],
  controllers: [HealthController],
})
export class AppModule {}
