import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import type { App } from 'supertest/types.js';

import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/configure-app.js';

/**
 * Boots the real app with the same setup as production (configureApp).
 * Needs the database from docker compose, migrated and seeded.
 * `customise` can swap providers, e.g. a scripted fake model for the assistant.
 */
export async function createTestApp(
  customise: (builder: TestingModuleBuilder) => TestingModuleBuilder = (b) => b,
): Promise<INestApplication<App>> {
  const moduleRef = await customise(Test.createTestingModule({ imports: [AppModule] })).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  configureApp(app, ['http://localhost:3000']);
  await app.init();
  return app;
}
