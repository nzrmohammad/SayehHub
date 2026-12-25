import { autoRetry } from '@grammyjs/auto-retry';
import { prisma } from '@sayeh/db';
import { FA_MESSAGES } from '@sayeh/shared';
import { Bot, GrammyError, HttpError } from 'grammy';
import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import { getAppConfig } from '../services/config.service.js';
import { adminComposer, isAdminTelegramId } from './composers/admin.composer.js';
import { featuresComposer } from './composers/features.composer.js';
import { historyComposer } from './composers/history.composer.js';
import { inlineComposer } from './composers/inline.composer.js';
import { linksComposer } from './composers/links.composer.js';
import { messageComposer } from './composers/message.composer.js';
import { moderationComposer } from './composers/moderation.composer.js';
import { settingsComposer } from './composers/settings.composer.js';
import { startComposer } from './composers/start.composer.js';
import { rateLimitMiddleware } from './middlewares/rate-limit.js';

export interface CreateBotOptions {
  token?: string;
  includeAdmin?: boolean;
}

export function createBot(options: CreateBotOptions = {}): Bot {
  const bot = new Bot(options.token ?? env.BOT_TOKEN);
  const includeAdmin = options.includeAdmin ?? true;

  bot.api.config.use(
    autoRetry({
      maxRetryAttempts: 3,
      maxDelaySeconds: 10,
    }),
  );

  bot.use(rateLimitMiddleware);

  // Dynamic maintenance mode controlled from Admin Panel without redeployment
  bot.use(async (ctx, next) => {
    const userId = ctx.from?.id;
    if (userId && !isAdminTelegramId(userId)) {
      const cfg = await getAppConfig().catch(() => ({ maintenanceMode: false }));
      if (cfg.maintenanceMode) {
        const notice = '🛠 بات موقتاً در حال به‌روزرسانی است؛ کمی بعد دوباره سر بزن!';
        if (ctx.callbackQuery) {
          await ctx.answerCallbackQuery({ text: notice, show_alert: true });
        } else if (ctx.message) {
          await ctx.reply(notice);
        }
        return;
      }
    }
    await next();
  });

  bot.use(startComposer);
  bot.use(inlineComposer);
  if (includeAdmin) {
    bot.use(adminComposer);
  }
  bot.use(featuresComposer);
  bot.use(linksComposer);
  bot.use(moderationComposer);
  bot.use(settingsComposer);
  bot.use(historyComposer);
  bot.use(messageComposer);

  bot.catch(async (err) => {
    const { ctx, error } = err;
    logger.error(
      {
        updateId: ctx.update.update_id,
        errorName: error instanceof Error ? error.name : 'UnknownError',
      },
      'Unhandled bot error',
    );

    if (error instanceof GrammyError) {
      if (error.error_code === 403 && ctx.from) {
        await prisma.user
          .updateMany({
            where: { telegramId: BigInt(ctx.from.id) },
            data: { isActive: false },
          })
          .catch(() => undefined);
        return;
      }
      if (error.description.includes('message is not modified')) {
        return;
      }
    } else if (error instanceof HttpError) {
      logger.error({ err: error }, 'Telegram network error');
    }

    await ctx.reply(FA_MESSAGES.unexpectedError).catch(() => undefined);
  });

  return bot;
}
