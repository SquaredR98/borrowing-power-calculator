import { Module } from '@nestjs/common';

import { DataModule } from './data/data.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { AssistantModule } from './modules/assistant/assistant.module.js';
import { CalculatorModule } from './modules/calculator/calculator.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { LendersModule } from './modules/lenders/lenders.module.js';
import { ReportsModule } from './modules/reports/reports.module.js';
import { ScenariosModule } from './modules/scenarios/scenarios.module.js';

/**
 * Root module.
 *   data/     → DataModule (database access, global)
 *   modules/  → one Nest module per feature (HTTP + business flow)
 *   lib/, utils/, common/ → plain reusable code, imported where needed
 */
@Module({
  imports: [
    DataModule,
    HealthModule,
    LendersModule,
    CalculatorModule,
    ScenariosModule,
    AssistantModule,
    AdminModule,
    ReportsModule,
  ],
})
export class AppModule {}
