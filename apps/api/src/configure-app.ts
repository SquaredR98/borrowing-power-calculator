import type { INestApplication } from '@nestjs/common';

import { createValidationPipe } from './common/validation.pipe.js';

/**
 * App-wide setup shared by main.ts and the e2e tests, so tests exercise
 * exactly what runs in production (prefix, validation, CORS).
 */
export function configureApp(app: INestApplication, webOrigin: string): INestApplication {
  app.setGlobalPrefix('api');
  app.useGlobalPipes(createValidationPipe());
  // Only the web front end may call the API from a browser.
  app.enableCors({ origin: webOrigin });
  app.enableShutdownHooks();
  return app;
}
