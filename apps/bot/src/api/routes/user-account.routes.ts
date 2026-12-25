import { ICEBREAKER_CHALLENGES, PROMPT_PRESETS } from '@sayeh/shared';
import type { FastifyInstance } from 'fastify';
import { type Bot } from 'grammy';
import { env } from '../../config/env.js';
import { checkSponsorMembership } from '../../services/sponsor.service.js';
import { logEventToTopic } from '../../services/topic-logger.service.js';
import { redeemPromoCode } from '../../services/promo.service.js';
import { createSupportTicket, listUserTickets } from '../../services/ticket.service.js';
import {
  deleteUserTenantBot,
  listUserTenantBots,
  renewTenantSubscription,
  submitTenantBot,
} from '../../services/tenant.service.js';
import {
  createCardTopupOrder,
  createTonTopupOrder,
  getOwnerWalletSummary,
  listStorePackages,
  verifyTonOrderByPolling,
} from '../../services/payment-gateway.service.js';
import {
  deleteUserAccount,
  getAdvancedUserStats,
  getUserWeeklyDigest,
} from '../../services/extras.service.js';
import {
  cancelScheduledPost,
  enqueueScheduledPost,
  listUserScheduledPosts,
} from '../../services/scheduled-post.service.js';
import { getStarsStatus, redeemCatalogItem } from '../../services/stars.service.js';
import { getUser7DayStats, setAliasPrivateNote } from '../../services/message.service.js';
import { createPoll, deletePoll, listUserPolls } from '../../services/poll.service.js';
import {
  addQuickReply,
  deleteQuickReply,
  listQuickReplies,
} from '../../services/quick-reply.service.js';
import { getReferralSummary } from '../../services/referral.service.js';
import { getOrCreateUserSettings } from '../../services/settings.service.js';

import {
  authenticate,
  promoRedeemSchema,
  aliasNoteSchema,
  ticketCreateSchema,
  redeemStarsSchema,
  scheduledPostCreateSchema,
  quickReplyBodySchema,
  createPollBodySchema,
  tenantSubmitSchema,
  tenantRenewSchema,
  topupAmountSchema,
} from './route-helpers.js';

export function registerUserAccountRoutes(server: FastifyInstance, bot: Bot): void {
  server.get('/api/me', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const settings = await getOrCreateUserSettings(auth.user.id);
    return {
      user: auth.user,
      settings,
      isAdmin: auth.isAdmin,
      botUsername: env.BOT_USERNAME,
    };
  });

  server.get('/api/presets', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    return { presets: PROMPT_PRESETS, icebreakers: ICEBREAKER_CHALLENGES };
  });

  server.get('/api/stats/digest', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    return getUserWeeklyDigest(auth.user.id);
  });

  server.get('/api/stars', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    return getStarsStatus(auth.user.id);
  });

  server.get('/api/packages', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const packages = await listStorePackages(true);
    return { packages };
  });

  // Minimal privacy-safe public bio-link HTML page for Instagram / social bio sharing

  server.get('/api/wallet', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    return getOwnerWalletSummary(auth.user.id);
  });

  server.post('/api/wallet/card-order', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const parsed = topupAmountSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    const res = await createCardTopupOrder(auth.user.id, parsed.data.baseToman);
    if (!res.ok) return reply.code(409).send({ error: res.reason });
    return res;
  });

  server.post('/api/wallet/ton-order', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const parsed = topupAmountSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    const res = await createTonTopupOrder(auth.user.id, parsed.data.baseToman);
    if (!res.ok) return reply.code(409).send({ error: res.reason });
    return res;
  });

  server.post<{ Params: { id: string } }>(
    '/api/wallet/ton-order/:id/verify',
    async (request, reply) => {
      const auth = await authenticate(request, reply);
      if (!auth) return;
      const res = await verifyTonOrderByPolling(request.params.id, auth.user.id);
      if (!res.ok) return reply.code(404).send({ error: res.reason });
      return res;
    },
  );

  server.get('/api/sponsor/status', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    return checkSponsorMembership(bot, BigInt(auth.telegramId), auth.user.id);
  });

  // ── Multi-Tenant White-Label Bot Builder (Sayeh Cloud) ──────────────────
  server.get('/api/tenants', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const bots = await listUserTenantBots(auth.user.id);
    return { bots };
  });

  server.post('/api/tenants', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const parsed = tenantSubmitSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    const res = await submitTenantBot({ ownerId: auth.user.id, ...parsed.data });
    if (!res.ok) {
      const status = res.reason === 'duplicate_token' ? 409 : 400;
      return reply.code(status).send({ error: res.reason.toUpperCase() });
    }
    void logEventToTopic(bot, 'users', '🤖 درخواست ربات اختصاصی جدید (نیاز به تایید)', [
      `نام برند: ${res.bot.displayName}`,
      `ربات: @${res.bot.username ?? 'unknown'}`,
      `پلن: ${res.bot.plan}`,
      `توکن: ${res.bot.maskedToken}`,
    ]);
    return reply.code(201).send({ bot: res.bot });
  });

  server.post<{ Params: { id: string } }>('/api/tenants/:id/renew', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const parsed = tenantRenewSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    const res = await renewTenantSubscription(auth.user.id, request.params.id, parsed.data.plan);
    if (!res.ok) {
      return reply
        .code(res.reason === 'insufficient' ? 409 : 404)
        .send({ error: res.reason.toUpperCase() });
    }
    return { bot: res.bot };
  });

  server.delete<{ Params: { id: string } }>('/api/tenants/:id', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const ok = await deleteUserTenantBot(auth.user.id, request.params.id);
    if (!ok) return reply.code(404).send({ error: 'NOT_FOUND' });
    return { ok: true };
  });

  // Dynamic per-tenant Telegram webhook receiver (secret verified via timingSafeEqual)

  server.post('/api/promo/redeem', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const parsed = promoRedeemSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    const res = await redeemPromoCode(auth.user.id, parsed.data.code);
    if (!res.ok) return reply.code(409).send({ error: res.reason.toUpperCase() });
    return res;
  });

  server.post<{ Params: { aliasId: string } }>(
    '/api/aliases/:aliasId/note',
    async (request, reply) => {
      const auth = await authenticate(request, reply);
      if (!auth) return;
      const parsed = aliasNoteSchema.safeParse(request.body);
      if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
      const ok = await setAliasPrivateNote(auth.user.id, request.params.aliasId, parsed.data.note);
      if (!ok) return reply.code(404).send({ error: 'NOT_FOUND' });
      return { ok: true };
    },
  );

  server.get('/api/tickets', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const tickets = await listUserTickets(auth.user.id);
    return { tickets };
  });

  server.post('/api/tickets', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const parsed = ticketCreateSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    const ticket = await createSupportTicket({ userId: auth.user.id, ...parsed.data });
    void logEventToTopic(bot, 'users', '🎫 تیکت پشتیبانی جدید', [
      `موضوع: ${ticket.subject}`,
      `کاربر: ${String(auth.telegramId)}`,
    ]);
    return reply.code(201).send({ ticket });
  });

  server.post('/api/stars/redeem', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const parsed = redeemStarsSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    const res = await redeemCatalogItem(auth.user.id, parsed.data.itemId);
    if (!res.ok) return reply.code(409).send({ error: 'INSUFFICIENT_CREDITS' });
    return res;
  });

  server.get('/api/scheduled-posts', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const posts = await listUserScheduledPosts(auth.user.id);
    return { posts };
  });

  server.post('/api/scheduled-posts', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const parsed = scheduledPostCreateSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    const settings = await getOrCreateUserSettings(auth.user.id);
    if (!settings.channelUsername) {
      return reply.code(400).send({ error: 'NO_CHANNEL_CONFIGURED' });
    }
    const post = await enqueueScheduledPost({
      userId: auth.user.id,
      ...(parsed.data.messageId ? { messageId: parsed.data.messageId } : {}),
      channel: settings.channelUsername,
      text: parsed.data.text,
      ...(parsed.data.delayMinutes !== undefined ? { delayMinutes: parsed.data.delayMinutes } : {}),
    });
    return reply.code(201).send({ post });
  });

  server.delete<{ Params: { id: string } }>('/api/scheduled-posts/:id', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const ok = await cancelScheduledPost(auth.user.id, request.params.id);
    if (!ok) return reply.code(404).send({ error: 'NOT_FOUND' });
    return { ok: true };
  });

  server.get('/api/stats/weekly', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const points = await getUser7DayStats(auth.user.id);
    return { points };
  });

  server.get('/api/stats/advanced', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    return getAdvancedUserStats(auth.user.id);
  });

  server.delete('/api/me', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    await deleteUserAccount(auth.user.id);
    return { ok: true };
  });

  // ── Quick Replies & Anonymous Polls ─────────────────────────────────────
  server.get('/api/quick-replies', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    return { items: await listQuickReplies(auth.user.id) };
  });

  server.post('/api/quick-replies', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const parsed = quickReplyBodySchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    const res = await addQuickReply(auth.user.id, parsed.data.text);
    if (!res.ok) return reply.code(res.reason === 'limit' ? 409 : 400).send({ error: res.reason });
    return reply.code(201).send({ item: res.item });
  });

  server.delete<{ Params: { id: string } }>('/api/quick-replies/:id', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const ok = await deleteQuickReply(auth.user.id, request.params.id);
    if (!ok) return reply.code(404).send({ error: 'NOT_FOUND' });
    return { ok: true };
  });

  server.get('/api/polls', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    return { polls: await listUserPolls(auth.user.id), botUsername: env.BOT_USERNAME };
  });

  server.post('/api/polls', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const parsed = createPollBodySchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    const res = await createPoll({
      userId: auth.user.id,
      question: parsed.data.question,
      options: parsed.data.options,
    });
    if (!res.ok) return reply.code(res.reason === 'limit' ? 409 : 400).send({ error: res.reason });
    return reply.code(201).send({ poll: res.poll });
  });

  server.delete<{ Params: { id: string } }>('/api/polls/:id', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const ok = await deletePoll(auth.user.id, request.params.id);
    if (!ok) return reply.code(404).send({ error: 'NOT_FOUND' });
    return { ok: true };
  });

  server.get('/api/referral', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const referral = await getReferralSummary(auth.user.id);
    return { referral, botUsername: env.BOT_USERNAME };
  });

  // ── Messages (Cursor-paginated, privacy-safe DTOs) ──────────────────────
}
