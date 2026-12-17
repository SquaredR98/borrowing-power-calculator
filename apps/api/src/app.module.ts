import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller.js';

/** Root module. Feature modules (calculator, lenders, scenarios, assistant) are imported here. */
@Module({
  imports: [],
  controllers: [HealthController],
})
export class AppModule {}
