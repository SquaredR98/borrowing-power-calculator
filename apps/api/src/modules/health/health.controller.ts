import { Controller, Get } from '@nestjs/common';

import { env } from '../../config/env.js';

/** The commit this server was built from: set by Render, or APP_VERSION, else "local". */
const VERSION = (env.APP_VERSION ?? env.RENDER_GIT_COMMIT ?? 'local').slice(0, 12);

/**
 * Liveness probe used by Docker, Render and CI. `version` lets the deploy job
 * confirm the commit it just deployed is the one answering.
 */
@Controller('health')
export class HealthController {
  @Get()
  check(): { status: 'ok'; version: string } {
    return { status: 'ok', version: VERSION };
  }
}
