import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { env } from './config/env.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  // Only the web front end may call the API from a browser.
  app.enableCors({ origin: env.WEB_ORIGIN });
  app.enableShutdownHooks();
  await app.listen(env.PORT);
}
await bootstrap();
