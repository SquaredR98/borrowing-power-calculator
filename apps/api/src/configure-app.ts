import type { INestApplication } from '@nestjs/common';

import { createValidationPipe } from './common/validation.pipe.js';

/**
 * App-wide setup shared by main.ts and the e2e tests, so tests exercise
 * exactly what runs in production (prefix, validation, CORS).
 */
export function configureApp(app: INestApplication, webOrigins: string[]): INestApplication {
  app.setGlobalPrefix('api');
  app.useGlobalPipes(createValidationPipe());
  // Only the web front end(s) may call the API from a browser.
  app.enableCors({
    origin: webOrigins,
    // Lets the web app read the PDF's suggested file name (browsers hide it cross-origin otherwise).
    exposedHeaders: ['Content-Disposition'],
  });
  app.enableShutdownHooks();
  return app;
}
