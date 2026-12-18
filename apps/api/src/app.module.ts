import { Module } from '@nestjs/common';
import { CalculatorModule } from './calculator/calculator.module.js';
import { HealthController } from './health/health.controller.js';
import { LendersModule } from './lenders/lenders.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ScenariosModule } from './scenarios/scenarios.module.js';

/** Root module: wires the feature modules together. */
@Module({
  imports: [PrismaModule, LendersModule, CalculatorModule, ScenariosModule],
  controllers: [HealthController],
})
export class AppModule {}
