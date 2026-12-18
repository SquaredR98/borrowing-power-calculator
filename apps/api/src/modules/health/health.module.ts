import { Module } from '@nestjs/common';

import { HealthController } from './health.controller.js';

/** GET /api/health for Docker and hosting health checks. */
@Module({
  controllers: [HealthController],
})
export class HealthModule {}
