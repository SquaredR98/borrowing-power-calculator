import 'dotenv/config';

import { z } from 'zod';

/**
 * All environment variables the API reads, validated once at startup.
 * The app fails fast with a clear message instead of breaking later.
 * Secrets are only ever read from here, never logged.
 */
const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  WEB_ORIGIN: z.string().default('http://localhost:3000'),

  // AI assistant. Ollama is optional (local development); Claude always uses the broker's own key.
  OLLAMA_URL: z.preprocess((v) => (v === '' ? undefined : v), z.url().optional()),
  OLLAMA_MODEL: z.string().default('qwen3:4b-instruct'),
  ANTHROPIC_MODEL: z.string().default('claude-opus-5-5'),
  ANTHROPIC_EFFORT: z.enum(['low', 'medium', 'high']).default('medium'),
  /** Whole-conversation-turn deadline, including every model call and tool run. */
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(90_000),
  /** Most model calls per question (each tool round trip is one). */
  AI_MAX_STEPS: z.coerce.number().int().min(1).max(10).default(5),
});

export type Env = z.infer<typeof EnvSchema>;

function loadEnv(): Env {
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    // Print only which variables are wrong, never their values.
    const problems = parsed.error.issues
      .map((i) => `  ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment variables:\n${problems}`);
  }
  return parsed.data;
}

export const env = loadEnv();
