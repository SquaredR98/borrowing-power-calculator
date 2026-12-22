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
  /** Browser origins allowed to call the API, comma-separated (e.g. the Vercel URL, http://localhost:3000). */
  WEB_ORIGIN: z
    .string()
    .default('http://localhost:3000')
    .transform((v) =>
      v
        .split(',')
        .map((o) => o.trim().replace(/\/$/, '')) // "https://x.app/" → "https://x.app"
        .filter(Boolean),
    ),
  /**
   * Secret that unlocks the admin endpoints (changing lender rules). Leave unset to keep
   * admin editing switched off. At least 16 characters; generate one, never reuse a password.
   */
  ADMIN_TOKEN: z.preprocess(
    (v) => (v === '' ? undefined : v),
    z.string().min(16, 'ADMIN_TOKEN must be at least 16 characters').optional(),
  ),
  /** Shown by /api/health so deployments can be verified. Render sets RENDER_GIT_COMMIT itself. */
  APP_VERSION: z.string().optional(),
  RENDER_GIT_COMMIT: z.string().optional(),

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
