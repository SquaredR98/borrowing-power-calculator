import { Controller, Get } from '@nestjs/common';

/** Liveness probe used by Docker, Render and CI smoke tests. */
@Controller('health')
export class HealthController {
  @Get()
  check(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
