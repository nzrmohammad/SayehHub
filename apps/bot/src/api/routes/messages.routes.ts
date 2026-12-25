import { Readable } from 'node:stream';
import { encodeCallback, escapeHtml, FA_MESSAGES, formatAnonymousAlias } from '@sayeh/shared';
import type { FastifyInstance } from 'fastify';
import { InlineKeyboard, type Bot } from 'grammy';
import { buildSenderReplyKeyboard } from '../../bot/keyboards/message.keyboard.js';
import { env } from '../../config/env.js';
import { deliverTelegramMessage } from '../../lib/telegram-delivery.js';
import { TtlCache } from '../../lib/ttl-cache.js';
import { logEventToTopic } from '../../services/topic-logger.service.js';
import { buildKeepsakeHtml } from '../../services/extras.service.js';
import {
  approveMessageRequest,
  deleteAllReadMessages,
  exportUserMessages,
  getMessageMediaFileId,
  getMessageThread,
  listRecipientMessages,
  openRecipientMessage,
  reportMessage,
  sendReplyToMessage,
  setMessageReaction,
  setMessageTag,
  softDeleteMessage,
  toggleBlockByAlias,
  togglePinMessage,
  toggleStarMessage,
} from '../../services/message.service.js';
import { createRevealRequest } from '../../services/reveal.service.js';
import { getOrCreateUserSettings } from '../../services/settings.service.js';
import { prisma } from '@sayeh/db';
import { signMediaToken, verifyMediaToken } from '../media-token.js';

import {
  authenticate,
  messagesQuerySchema,
  tagBodySchema,
  publishBodySchema,
  reactionBodySchema,
  replyBodySchema,
} from './route-helpers.js';

const mediaFilePathCache = new TtlCache<string>(30 * 60_000, 300);

export function registerMessageRoutes(server: FastifyInstance, bot: Bot): void {
  server.post<{ Params: { id: string } }>('/api/messages/:id/approve', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const ok = await approveMessageRequest(auth.user.id, request.params.id);
    if (!ok) return reply.code(404).send({ error: 'NOT_FOUND' });
    return { ok: true };
  });

  server.get('/api/messages', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const parsed = messagesQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'INVALID_QUERY' });
    }
    return listRecipientMessages({
      recipientId: auth.user.id,
      filter: parsed.data.filter,
      ...(parsed.data.cursor ? { cursorMessageId: parsed.data.cursor } : {}),
      ...(parsed.data.q ? { searchQuery: parsed.data.q } : {}),
      ...(parsed.data.tag ? { tag: parsed.data.tag } : {}),
    });
  });

  server.get('/api/messages/export', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const items = await exportUserMessages(auth.user.id);
    reply.header('Content-Disposition', 'attachment; filename="sayeh-messages.json"');
    return { exportedAt: new Date().toISOString(), count: items.length, items };
  });

  server.get('/api/messages/export/html', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const items = await exportUserMessages(auth.user.id);
    reply.header('Content-Disposition', 'attachment; filename="sayeh-keepsake.html"');
    return reply.type('text/html; charset=utf-8').send(buildKeepsakeHtml(items));
  });

  server.post<{ Params: { id: string } }>('/api/messages/:id/pin', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const res = await togglePinMessage(auth.user.id, request.params.id);
    if (!res.ok) {
      return reply
        .code(res.reason === 'limit' ? 409 : 404)
        .send({ error: res.reason.toUpperCase() });
    }
    return { isPinned: res.isPinned };
  });

  server.post<{ Params: { id: string } }>('/api/messages/:id/tag', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const parsed = tagBodySchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    const ok = await setMessageTag(auth.user.id, request.params.id, parsed.data.tag);
    if (!ok) return reply.code(404).send({ error: 'NOT_FOUND' });
    return { tag: parsed.data.tag };
  });

  server.post<{ Params: { id: string } }>('/api/messages/:id/publish', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const parsed = publishBodySchema.safeParse(request.body ?? {});
    const settings = await getOrCreateUserSettings(auth.user.id);
    if (!settings.channelUsername) {
      return reply.code(400).send({ error: 'CHANNEL_NOT_CONFIGURED' });
    }
    const msg = await openRecipientMessage(auth.user.id, request.params.id);
    if (!msg) return reply.code(404).send({ error: 'NOT_FOUND' });

    const body = msg.text ? escapeHtml(msg.text) : `[${msg.mediaType}]`;
    const replyLine =
      parsed.success && parsed.data.replyText
        ? `\n\n<b>پاسخ:</b>\n${escapeHtml(parsed.data.replyText)}`
        : '';
    const cleanChannel = settings.channelUsername.replace(/^@/, '');
    const text = `<b>پیام در سایه:</b>\n${body}${replyLine}\n\n@${auth.botUsername}`;

    try {
      await bot.api.sendMessage(`@${cleanChannel}`, text, { parse_mode: 'HTML' });
      return { ok: true, channel: cleanChannel };
    } catch {
      return reply.code(502).send({ error: 'CHANNEL_PUBLISH_FAILED' });
    }
  });

  server.get<{ Params: { id: string } }>('/api/messages/:id', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const message = await openRecipientMessage(auth.user.id, request.params.id);
    if (!message) {
      return reply.code(404).send({ error: 'NOT_FOUND' });
    }
    const mediaUrl = message.telegramFileId
      ? `/api/media/${message.id}?token=${encodeURIComponent(
          signMediaToken(message.id, auth.user.id, env.BOT_TOKEN),
        )}`
      : null;
    return { message: { ...message, mediaUrl } };
  });

  server.post<{ Params: { id: string } }>('/api/messages/:id/reaction', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const parsed = reactionBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'INVALID_BODY' });
    }
    const res = await setMessageReaction(auth.user.id, request.params.id, parsed.data.reaction);
    if (!res) {
      return reply.code(404).send({ error: 'NOT_FOUND' });
    }
    if (res.reaction) {
      void deliverTelegramMessage({
        api: bot.api,
        targetTelegramId: res.senderTelegramId,
        captionHtml: `به پیامت واکنش نشان داده شد: ${res.reaction}\n\n<i>${escapeHtml(res.snippet)}</i>`,
        media: { mediaType: 'TEXT', text: res.snippet, telegramFileId: null },
      }).catch(() => undefined);
    }
    return { reaction: res.reaction };
  });

  server.get<{ Params: { id: string } }>('/api/messages/:id/thread', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const thread = await getMessageThread(auth.user.id, request.params.id);
    return { thread };
  });

  // Authenticated Telegram media proxy (accepts either signed short-lived token or initData header)
  server.get<{ Params: { id: string }; Querystring: { token?: string } }>(
    '/api/media/:id',
    async (request, reply) => {
      let recipientId: string | null = null;

      if (request.query.token) {
        const msgOwner = await prisma.message.findFirst({
          where: { id: request.params.id, deletedAt: null },
          select: { recipientId: true },
        });
        if (
          msgOwner &&
          verifyMediaToken(
            request.params.id,
            msgOwner.recipientId,
            request.query.token,
            env.BOT_TOKEN,
          )
        ) {
          recipientId = msgOwner.recipientId;
        } else {
          return reply.code(401).send({ error: 'INVALID_MEDIA_TOKEN' });
        }
      } else {
        const auth = await authenticate(request, reply);
        if (!auth) return;
        recipientId = auth.user.id;
      }

      const media = await getMessageMediaFileId(recipientId, request.params.id);
      if (!media) {
        return reply.code(404).send({ error: 'NOT_FOUND' });
      }
      let filePath = mediaFilePathCache.get(media.fileId);
      if (!filePath) {
        const file = await bot.api.getFile(media.fileId);
        if (!file.file_path) {
          return reply.code(404).send({ error: 'FILE_UNAVAILABLE' });
        }
        filePath = file.file_path;
        mediaFilePathCache.set(media.fileId, filePath);
      }
      const telegramFileUrl = `https://api.telegram.org/file/bot${env.BOT_TOKEN}/${filePath}`;
      const upstream = await fetch(telegramFileUrl, {
        signal: AbortSignal.timeout(15_000),
      });
      if (!upstream.ok || !upstream.body) {
        mediaFilePathCache.delete(media.fileId);
        return reply.code(502).send({ error: 'UPSTREAM_FAILED' });
      }
      const contentType = upstream.headers.get('content-type') ?? 'application/octet-stream';
      const contentLength = upstream.headers.get('content-length');
      reply.header('Cache-Control', 'private, max-age=3600');
      if (contentLength) {
        reply.header('Content-Length', contentLength);
      }
      return reply.type(contentType).send(Readable.fromWeb(upstream.body));
    },
  );

  server.post<{ Params: { id: string } }>('/api/messages/:id/star', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const isStarred = await toggleStarMessage(auth.user.id, request.params.id);
    if (isStarred === null) {
      return reply.code(404).send({ error: 'NOT_FOUND' });
    }
    return { isStarred };
  });

  server.delete<{ Params: { id: string } }>('/api/messages/:id', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const deleted = await softDeleteMessage(auth.user.id, request.params.id);
    if (!deleted) {
      return reply.code(404).send({ error: 'NOT_FOUND' });
    }
    return { ok: true };
  });

  server.post('/api/messages/delete-read', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const deletedCount = await deleteAllReadMessages(auth.user.id);
    return { deletedCount };
  });

  server.post<{ Params: { id: string } }>('/api/messages/:id/reply', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const parsed = replyBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'INVALID_BODY' });
    }

    const res = await sendReplyToMessage({
      actorUserId: auth.user.id,
      targetMessageId: request.params.id,
      role: 'recipient',
      mediaType: 'TEXT',
      text: parsed.data.text,
      telegramFileId: null,
    });
    if (!res.ok) {
      return reply.code(404).send({ error: res.reason });
    }

    const delivered = await deliverTelegramMessage({
      api: bot.api,
      targetTelegramId: res.targetTelegramId,
      captionHtml: FA_MESSAGES.incomingReplyFromRecipient(escapeHtml(parsed.data.text)),
      media: { mediaType: 'TEXT', text: parsed.data.text, telegramFileId: null },
      replyMarkup: buildSenderReplyKeyboard(res.messageId),
    });
    return { ok: true, delivered };
  });

  server.post<{ Params: { id: string } }>('/api/messages/:id/reveal', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const res = await createRevealRequest(auth.user.id, request.params.id);
    if (!res.ok) {
      const status = res.reason === 'not_found' ? 404 : 409;
      return reply.code(status).send({ error: res.reason.toUpperCase() });
    }

    const kb = new InlineKeyboard()
      .text(
        '✅ بله، هویتم نمایش داده شود',
        encodeCallback({ type: 'reveal_approve', requestId: res.requestId }),
      )
      .row()
      .text(
        '🔒 نه، ناشناس بمانم',
        encodeCallback({ type: 'reveal_decline', requestId: res.requestId }),
      );

    await deliverTelegramMessage({
      api: bot.api,
      targetTelegramId: res.senderTelegramId,
      captionHtml:
        '🙋 <b>درخواست آشکارسازی هویت</b>\n\n' +
        'گیرنده این پیام از تو پرسیده آیا مایل هستی هویتت نمایش داده شود؟\n\n' +
        `<i>${escapeHtml(res.snippet)}</i>\n\n` +
        'این کاملاً اختیاری است؛ تا وقتی تأیید نکنی ناشناس می‌مانی.',
      media: { mediaType: 'TEXT', text: res.snippet, telegramFileId: null },
      replyMarkup: kb,
    });
    return { ok: true };
  });

  server.post<{ Params: { id: string } }>('/api/messages/:id/report', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const res = await reportMessage(auth.user.id, request.params.id);
    if (res.status === 'not_found') {
      return reply.code(404).send({ error: 'NOT_FOUND' });
    }
    if (res.status === 'created') {
      const alertHtml = FA_MESSAGES.adminReportAlert(
        request.params.id,
        formatAnonymousAlias(res.aliasNumber),
        escapeHtml(res.snippet),
      );
      await Promise.allSettled([
        ...env.adminTelegramIds.map((adminId) =>
          deliverTelegramMessage({
            api: bot.api,
            targetTelegramId: adminId,
            captionHtml: alertHtml,
            media: { mediaType: 'TEXT', text: res.snippet, telegramFileId: null },
          }),
        ),
        logEventToTopic(bot, 'reports', '🚨 گزارش تخلف جدید', [
          `پیام: ${request.params.id}`,
          `فرستنده (محلی): ${formatAnonymousAlias(res.aliasNumber)}`,
          `خلاصه: ${res.snippet}`,
        ]),
      ]);
    }
    return { status: res.status };
  });

  server.post<{ Params: { aliasId: string } }>(
    '/api/aliases/:aliasId/block',
    async (request, reply) => {
      const auth = await authenticate(request, reply);
      if (!auth) return;
      const res = await toggleBlockByAlias(auth.user.id, request.params.aliasId);
      if (!res) {
        return reply.code(404).send({ error: 'NOT_FOUND' });
      }
      return res;
    },
  );

  // ── Share Links ─────────────────────────────────────────────────────────
}
