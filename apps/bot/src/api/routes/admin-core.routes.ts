import { Readable } from 'node:stream';
import { BROADCAST_SEGMENTS, escapeHtml } from '@sayeh/shared';
import type { FastifyInstance } from 'fastify';
import { type Bot } from 'grammy';
import { isAdminTelegramId } from '../../bot/composers/admin.composer.js';
import { env } from '../../config/env.js';
import { deliverTelegramMessage } from '../../lib/telegram-delivery.js';
import { TtlCache } from '../../lib/ttl-cache.js';
import {
  countBroadcastSegment,
  deliveryTelemetry,
  runBroadcastJob,
  setBroadcastStatus,
} from '../../services/broadcast-worker.js';
import {
  banSenderFromReport,
  bulkBanFromReports,
  bulkDismissReports,
  bulkSetUsersBanned,
  createBroadcastRecord,
  dismissReport,
  get30DayStats,
  getAdminStats,
  getReportDetailForAdmin,
  getSystemHealth,
  listOpenReports,
  listRecentAuditLogs,
  listRecentBroadcasts,
  searchUsersForAdmin,
  setUserBanned,
  updateAdminUserPerks,
} from '../../services/admin.service.js';
import {
  createSponsorChannel,
  deleteSponsorChannel,
  listSponsorChannels,
  toggleSponsorChannel,
} from '../../services/sponsor.service.js';
import {
  getTopicLogConfig,
  logEventToTopic,
  setTopicLogConfig,
} from '../../services/topic-logger.service.js';
import { getConversionFunnel, getRevenueStats } from '../../services/ops-config.service.js';
import { accessLegalCaseRecord } from '../../services/legal-evidence.service.js';
import {
  getAppConfig,
  setFeatureFlags,
  setMaintenanceMode,
} from '../../services/config.service.js';
import { prisma } from '@sayeh/db';
import { verifyTelegramInitData } from '../telegram-auth.js';

import {
  authenticateAdmin,
  userPerksPatchSchema,
  sponsorCreateSchema,
  topicLogPatchSchema,
  legalRecordSchema,
  banBodySchema,
  bulkIdsSchema,
  appConfigPatchSchema,
  broadcastStatusSchema,
  broadcastSchema,
} from './route-helpers.js';

const avatarPathCache = new TtlCache<string | null>(30 * 60_000, 300);

export function registerAdminCoreRoutes(server: FastifyInstance, bot: Bot): void {
  server.get('/api/admin/stats', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    return getAdminStats();
  });

  server.get('/api/admin/stats/daily', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const series = await get30DayStats();
    return { series };
  });

  server.get<{
    Querystring: {
      q?: string;
      filter?: 'all' | 'active' | 'banned' | 'pro' | 'high_activity';
      sort?: 'newest' | 'most_received' | 'most_sent';
    };
  }>('/api/admin/users', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const users = await searchUsersForAdmin({
      query: request.query.q ?? '',
      filter: request.query.filter ?? 'all',
      sort: request.query.sort ?? 'newest',
    });
    return { users };
  });

  server.patch<{ Params: { id: string } }>('/api/admin/users/:id/perks', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const parsed = userPerksPatchSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    const ok = await updateAdminUserPerks(BigInt(auth.telegramId), request.params.id, parsed.data);
    if (!ok) return reply.code(404).send({ error: 'NOT_FOUND' });
    return { ok: true };
  });

  server.get<{ Params: { id: string }; Querystring: { initData?: string } }>(
    '/api/admin/users/:id/avatar',
    async (request, reply) => {
      const headerInit = request.headers['x-telegram-init-data'];
      const rawInit =
        typeof headerInit === 'string' && headerInit.length > 0
          ? headerInit
          : (request.query.initData ?? '');
      const verified = verifyTelegramInitData(rawInit, env.BOT_TOKEN);
      if (!verified || !isAdminTelegramId(verified.id)) {
        return reply.code(403).send({ error: 'FORBIDDEN' });
      }
      const user = await prisma.user.findUnique({
        where: { id: request.params.id },
        select: { telegramId: true },
      });
      if (!user) return reply.code(404).send({ error: 'NOT_FOUND' });
      try {
        const cacheKey = user.telegramId.toString();
        let filePath = avatarPathCache.get(cacheKey);
        if (filePath === undefined) {
          const photos = await bot.api.getUserProfilePhotos(Number(user.telegramId), { limit: 1 });
          const smallest = photos.photos[0]?.[0];
          if (!smallest) {
            avatarPathCache.set(cacheKey, null);
            return await reply.code(204).send();
          }
          const file = await bot.api.getFile(smallest.file_id);
          filePath = file.file_path ?? null;
          avatarPathCache.set(cacheKey, filePath);
        }
        if (!filePath) return await reply.code(204).send();
        const upstream = await fetch(
          `https://api.telegram.org/file/bot${env.BOT_TOKEN}/${filePath}`,
          { signal: AbortSignal.timeout(8_000) },
        );
        if (!upstream.ok || !upstream.body) {
          avatarPathCache.delete(cacheKey);
          return await reply.code(204).send();
        }
        reply.header('Content-Type', upstream.headers.get('content-type') ?? 'image/jpeg');
        reply.header('Cache-Control', 'private, max-age=1800');
        return await reply.send(Readable.fromWeb(upstream.body));
      } catch {
        return reply.code(204).send();
      }
    },
  );

  server.get('/api/admin/sponsors', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const channels = await listSponsorChannels(false);
    return { channels };
  });

  server.post('/api/admin/sponsors', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const parsed = sponsorCreateSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    const channel = await createSponsorChannel(parsed.data);
    return reply.code(201).send({ channel });
  });

  server.patch<{ Params: { id: string } }>('/api/admin/sponsors/:id', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const isActive = await toggleSponsorChannel(request.params.id);
    if (isActive === null) return reply.code(404).send({ error: 'NOT_FOUND' });
    return { isActive };
  });

  server.delete<{ Params: { id: string } }>('/api/admin/sponsors/:id', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const ok = await deleteSponsorChannel(request.params.id);
    if (!ok) return reply.code(404).send({ error: 'NOT_FOUND' });
    return { ok: true };
  });

  server.get('/api/admin/topics', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    return getTopicLogConfig();
  });

  server.patch('/api/admin/topics', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const parsed = topicLogPatchSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    return setTopicLogConfig(parsed.data, BigInt(auth.telegramId));
  });

  server.post('/api/admin/topics/test', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const ok = await logEventToTopic(bot, 'system', '✅ تست اتصال تاپیک‌های مدیریت سایه', [
      `ارسال شده توسط ادمین: ${String(auth.telegramId)}`,
      `زمان: ${new Date().toISOString()}`,
    ]);
    return { ok };
  });

  server.get('/api/admin/funnel', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const steps = await getConversionFunnel();
    return { steps };
  });

  server.get('/api/admin/revenue', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    return getRevenueStats();
  });

  server.post<{ Params: { id: string } }>(
    '/api/admin/reports/:id/legal-record',
    async (request, reply) => {
      const auth = await authenticateAdmin(request, reply);
      if (!auth) return;
      const parsed = legalRecordSchema.safeParse(request.body);
      if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
      const record = await accessLegalCaseRecord(
        BigInt(auth.telegramId),
        request.params.id,
        parsed.data.justification,
      );
      if (!record) return reply.code(404).send({ error: 'NOT_FOUND' });
      void logEventToTopic(bot, 'audit', '⚖️ ثبت دسترسی به پرونده حقوقی', [
        `پرونده: ${record.caseId}`,
        `گزارش: ${record.reportId}`,
        `دلیل: ${parsed.data.justification}`,
      ]);
      return { record };
    },
  );

  server.post<{ Params: { id: string } }>('/api/admin/users/:id/ban', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const parsed = banBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'INVALID_BODY' });
    }
    const ok = await setUserBanned(BigInt(auth.telegramId), request.params.id, parsed.data.banned);
    if (!ok) return reply.code(404).send({ error: 'NOT_FOUND' });
    return { ok: true };
  });

  server.get<{ Querystring: { q?: string } }>('/api/admin/audit', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const logs = await listRecentAuditLogs(60, request.query.q);
    return { logs };
  });

  server.get('/api/admin/health', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    return getSystemHealth(deliveryTelemetry);
  });

  server.post('/api/admin/users/bulk-ban', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const parsed = bulkIdsSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    const count = await bulkSetUsersBanned(
      BigInt(auth.telegramId),
      parsed.data.ids,
      parsed.data.banned ?? true,
    );
    return { count };
  });

  server.post('/api/admin/reports/bulk-dismiss', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const parsed = bulkIdsSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    const count = await bulkDismissReports(BigInt(auth.telegramId), parsed.data.ids);
    return { count };
  });

  server.post('/api/admin/reports/bulk-ban', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const parsed = bulkIdsSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    const count = await bulkBanFromReports(BigInt(auth.telegramId), parsed.data.ids);
    return { count };
  });

  server.get('/api/admin/config', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    return getAppConfig();
  });

  server.patch('/api/admin/config', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const parsed = appConfigPatchSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'INVALID_BODY' });
    }
    if (parsed.data.maintenanceMode !== undefined) {
      await setMaintenanceMode(parsed.data.maintenanceMode, BigInt(auth.telegramId));
    }
    if (parsed.data.featureFlags) {
      await setFeatureFlags(parsed.data.featureFlags, BigInt(auth.telegramId));
    }
    return getAppConfig();
  });

  server.get<{
    Querystring: { status?: 'OPEN' | 'ACTION_TAKEN' | 'DISMISSED' | 'ALL'; reason?: string };
  }>('/api/admin/reports', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const reports = await listOpenReports(40, request.query.status ?? 'OPEN', request.query.reason);
    return { reports };
  });

  server.get<{ Params: { id: string } }>('/api/admin/reports/:id', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const report = await getReportDetailForAdmin(request.params.id);
    if (!report) return reply.code(404).send({ error: 'NOT_FOUND' });
    return { report };
  });

  server.post<{ Params: { id: string } }>('/api/admin/reports/:id/ban', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const ok = await banSenderFromReport(BigInt(auth.telegramId), request.params.id);
    if (!ok) return reply.code(404).send({ error: 'NOT_FOUND' });
    return { ok: true };
  });

  server.post<{ Params: { id: string } }>(
    '/api/admin/reports/:id/dismiss',
    async (request, reply) => {
      const auth = await authenticateAdmin(request, reply);
      if (!auth) return;
      const ok = await dismissReport(BigInt(auth.telegramId), request.params.id);
      if (!ok) return reply.code(404).send({ error: 'NOT_FOUND' });
      return { ok: true };
    },
  );

  server.get('/api/admin/broadcasts', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const broadcasts = await listRecentBroadcasts(15);
    return { broadcasts, segments: BROADCAST_SEGMENTS };
  });

  server.post('/api/admin/broadcast/test', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const parsed = broadcastSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    const ok = await deliverTelegramMessage({
      api: bot.api,
      targetTelegramId: BigInt(auth.telegramId),
      captionHtml: `<b>[پیش‌نمایش ادمین]</b>\n\n${escapeHtml(parsed.data.text)}`,
      media: { mediaType: 'TEXT', text: parsed.data.text, telegramFileId: null },
    });
    return { ok };
  });

  server.post<{ Params: { id: string } }>(
    '/api/admin/broadcasts/:id/status',
    async (request, reply) => {
      const auth = await authenticateAdmin(request, reply);
      if (!auth) return;
      const parsed = broadcastStatusSchema.safeParse(request.body);
      if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
      const ok = await setBroadcastStatus(request.params.id, parsed.data.status);
      if (!ok) return reply.code(404).send({ error: 'NOT_FOUND' });
      if (parsed.data.status === 'RUNNING') {
        void runBroadcastJob(bot, request.params.id).catch(() => undefined);
      }
      return { ok: true, status: parsed.data.status };
    },
  );

  server.post('/api/admin/broadcast', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const parsed = broadcastSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'INVALID_BODY' });
    }

    const totalCount = await countBroadcastSegment(parsed.data.segment);
    const broadcastId = await createBroadcastRecord(
      BigInt(auth.telegramId),
      parsed.data.text,
      totalCount,
      parsed.data.segment,
    );

    void runBroadcastJob(bot, broadcastId).catch(() => undefined);

    return { broadcastId, queuedCount: totalCount, segment: parsed.data.segment };
  });
}
