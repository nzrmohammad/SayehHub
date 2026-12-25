import { prisma } from '@sayeh/db';
import Fastify from 'fastify';
import { webhookCallback } from 'grammy';
import { registerWebAppRoutes } from './api/register-routes.js';
import { createBot } from './bot/create-bot.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { connectRedis, disconnectRedis, redis } from './lib/redis.js';
import { resumeInterruptedBroadcasts } from './services/broadcast-worker.js';
import {
  startScheduledPostWorker,
  stopScheduledPostWorker,
} from './services/scheduled-post.service.js';

async function bootstrap(): Promise<void> {
  await connectRedis();
  const bot = createBot();
  const server = Fastify({
    logger: false,
    trustProxy: true,
    bodyLimit: 1_048_576,
  });

  server.get('/health', async (_req, reply) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      if (redis) {
        await redis.ping();
      }
      return { status: 'ok', mode: env.BOT_MODE, redis: redis ? 'connected' : 'disabled' };
    } catch (err) {
      logger.error({ err }, 'Health check failed');
      return reply.code(503).send({ status: 'degraded' });
    }
  });

  registerWebAppRoutes(server, bot);

  if (env.BOT_MODE === 'webhook') {
    const webhookPath = '/telegram/webhook';
    server.post(
      webhookPath,
      webhookCallback(bot, 'fastify', {
        secretToken: env.WEBHOOK_SECRET,
      }),
    );

    await server.listen({ host: env.HOST, port: env.PORT });
    await bot.init();
    if (env.WEBHOOK_URL) {
      await bot.api.setWebhook(env.WEBHOOK_URL, {
        secret_token: env.WEBHOOK_SECRET,
      });
    }
    void resumeInterruptedBroadcasts(bot);
    startScheduledPostWorker(bot);
    logger.info({ port: env.PORT, mode: 'webhook' }, 'SayehHubBot started');
  } else {
    await server.listen({ host: env.HOST, port: env.PORT });
    await bot.api.deleteWebhook({ drop_pending_updates: false });
    void bot.start({
      onStart: (botInfo) => {
        logger.info({ username: botInfo.username, mode: 'polling' }, 'SayehHubBot started');
        void resumeInterruptedBroadcasts(bot);
        startScheduledPostWorker(bot);
      },
    });
  }

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, 'Graceful shutdown initiated');
    stopScheduledPostWorker();
    await Promise.allSettled([bot.stop(), server.close(), prisma.$disconnect(), disconnectRedis()]);
    process.exit(0);
  };

  process.once('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.once('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

bootstrap().catch((err: unknown) => {
  logger.fatal({ err }, 'Fatal startup failure');
  process.exit(1);
});
