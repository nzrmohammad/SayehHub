import { LIMITS } from '@sayeh/shared';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

// Load monorepo root .env when running via `pnpm --filter @sayeh/bot`, keeping existing env vars intact.
const currentDir = dirname(fileURLToPath(import.meta.url));
const rootEnvPath = resolve(currentDir, '../../../../.env');
if (existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
}
dotenv.config();

const emptyToUndefined = (value: unknown): unknown =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
    BOT_TOKEN: z.string().min(10, 'BOT_TOKEN is required'),
    BOT_USERNAME: z.string().min(3).default(LIMITS.DEFAULT_BOT_USERNAME),
    BOT_MODE: z.enum(['polling', 'webhook']).default('polling'),
    WEBHOOK_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
    WEBHOOK_SECRET: z.preprocess(emptyToUndefined, z.string().min(16).optional()),
    WEBAPP_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
    ADMIN_TELEGRAM_IDS: z.string().default(''),
    HOST: z.string().default('0.0.0.0'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    DATABASE_URL: z.string().url(),
    REDIS_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
    TENANT_ENCRYPTION_KEY: z.preprocess(emptyToUndefined, z.string().min(16).optional()),
  })
  .superRefine((data, ctx) => {
    if (data.BOT_MODE === 'webhook') {
      if (!data.WEBHOOK_URL) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'WEBHOOK_URL is required when BOT_MODE=webhook',
          path: ['WEBHOOK_URL'],
        });
      }
      if (!data.WEBHOOK_SECRET) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'WEBHOOK_SECRET is required when BOT_MODE=webhook',
          path: ['WEBHOOK_SECRET'],
        });
      }
    }
  });

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid environment configuration:\n${details}`);
}

export const env = {
  ...parsed.data,
  adminTelegramIds: parsed.data.ADMIN_TELEGRAM_IDS.split(',')
    .map((id) => id.trim())
    .filter((id) => /^\d+$/.test(id))
    .map((id) => BigInt(id)),
};
