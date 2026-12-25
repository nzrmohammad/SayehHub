import type { FastifyInstance } from 'fastify';
import {
  createPromoCode,
  deletePromoCode,
  listPromoCodes,
  togglePromoCode,
} from '../../services/promo.service.js';
import { listAdminTickets, replySupportTicket } from '../../services/ticket.service.js';
import {
  getAutoModRules,
  getDynamicCopy,
  setAutoModRules,
  setDynamicCopy,
} from '../../services/ops-config.service.js';
import { listAdminTenantBots, reviewTenantBot } from '../../services/tenant.service.js';
import {
  deleteStorePackage,
  getPublicGatewayConfig,
  listStorePackages,
  patchGatewayConfig,
  upsertStorePackage,
} from '../../services/payment-gateway.service.js';
import { parseDepositSms } from '../../services/bank-sms-parser.js';
import { getLiveTonRateToman } from '../../services/ton-rate.service.js';
import { listAdminRoles, removeAdminRole, upsertAdminRole } from '../../services/rbac.service.js';
import { prisma } from '@sayeh/db';

import {
  authenticateAdmin,
  promoCreateSchema,
  ticketReplySchema,
  autoModPatchSchema,
  cmsPatchSchema,
  tenantReviewSchema,
  packageUpsertSchema,
  gatewaysPatchSchema,
  smsWebhookSchema,
  roleUpsertSchema,
} from './route-helpers.js';

export function registerAdminConfigRoutes(server: FastifyInstance): void {
  server.get('/api/admin/promos', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const promos = await listPromoCodes();
    return { promos };
  });

  server.post('/api/admin/promos', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const parsed = promoCreateSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    const promo = await createPromoCode(parsed.data);
    return reply.code(201).send({ promo });
  });

  server.patch<{ Params: { id: string } }>('/api/admin/promos/:id', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const isActive = await togglePromoCode(request.params.id);
    if (isActive === null) return reply.code(404).send({ error: 'NOT_FOUND' });
    return { isActive };
  });

  server.delete<{ Params: { id: string } }>('/api/admin/promos/:id', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const ok = await deletePromoCode(request.params.id);
    if (!ok) return reply.code(404).send({ error: 'NOT_FOUND' });
    return { ok: true };
  });

  server.get<{ Querystring: { status?: 'OPEN' | 'ANSWERED' | 'CLOSED' | 'ALL' } }>(
    '/api/admin/tickets',
    async (request, reply) => {
      const auth = await authenticateAdmin(request, reply);
      if (!auth) return;
      const tickets = await listAdminTickets(request.query.status ?? 'ALL');
      return { tickets };
    },
  );

  server.post<{ Params: { id: string } }>(
    '/api/admin/tickets/:id/reply',
    async (request, reply) => {
      const auth = await authenticateAdmin(request, reply);
      if (!auth) return;
      const parsed = ticketReplySchema.safeParse(request.body);
      if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
      const ticket = await replySupportTicket(
        request.params.id,
        parsed.data.reply,
        parsed.data.close ?? false,
      );
      if (!ticket) return reply.code(404).send({ error: 'NOT_FOUND' });
      return { ticket };
    },
  );

  server.get('/api/admin/automod', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    return getAutoModRules();
  });

  server.patch('/api/admin/automod', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const parsed = autoModPatchSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    return setAutoModRules(parsed.data, BigInt(auth.telegramId));
  });

  server.get('/api/admin/cms', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    return getDynamicCopy();
  });

  server.patch('/api/admin/cms', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const parsed = cmsPatchSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    return setDynamicCopy(parsed.data, BigInt(auth.telegramId));
  });

  server.get<{
    Querystring: { status?: 'PENDING_APPROVAL' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED' | 'ALL' };
  }>('/api/admin/tenants', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const bots = await listAdminTenantBots(request.query.status ?? 'ALL');
    return { bots };
  });

  server.post<{ Params: { id: string } }>(
    '/api/admin/tenants/:id/review',
    async (request, reply) => {
      const auth = await authenticateAdmin(request, reply);
      if (!auth) return;
      const parsed = tenantReviewSchema.safeParse(request.body);
      if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
      const updated = await reviewTenantBot({
        actorTelegramId: BigInt(auth.telegramId),
        tenantId: request.params.id,
        ...parsed.data,
      });
      if (!updated) return reply.code(404).send({ error: 'NOT_FOUND' });
      return { bot: updated };
    },
  );

  server.get('/api/admin/packages', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const packages = await listStorePackages(false);
    return { packages };
  });

  server.post('/api/admin/packages', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const parsed = packageUpsertSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    const pkg = await upsertStorePackage(parsed.data);
    return reply.code(201).send({ package: pkg });
  });

  server.delete<{ Params: { id: string } }>('/api/admin/packages/:id', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const ok = await deleteStorePackage(request.params.id);
    if (!ok) return reply.code(404).send({ error: 'NOT_FOUND' });
    return { ok: true };
  });

  server.get('/api/admin/gateways', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    return getPublicGatewayConfig();
  });

  server.patch('/api/admin/gateways', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const parsed = gatewaysPatchSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    return patchGatewayConfig(parsed.data, BigInt(auth.telegramId));
  });

  server.post('/api/admin/gateways/test-sms', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const parsed = smsWebhookSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    const result = parseDepositSms(parsed.data.text);
    if (!result) return { parsed: null, matchingOrderCode: null };
    const order = await prisma.paymentOrder.findFirst({
      where: {
        gateway: 'CARD_TO_CARD',
        status: 'PENDING',
        uniqueToman: result.amountToman,
        expiresAt: { gt: new Date() },
      },
      select: { code: true },
    });
    return { parsed: result, matchingOrderCode: order?.code ?? null };
  });

  server.get('/api/admin/gateways/ton-rate', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const gw = await getPublicGatewayConfig();
    return getLiveTonRateToman(gw.tonRateToman);
  });

  server.get('/api/admin/roles', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const roles = await listAdminRoles();
    return { roles };
  });

  server.post('/api/admin/roles', async (request, reply) => {
    const auth = await authenticateAdmin(request, reply);
    if (!auth) return;
    const parsed = roleUpsertSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    const roles = await upsertAdminRole(parsed.data, BigInt(auth.telegramId));
    return { roles };
  });

  server.delete<{ Params: { telegramId: string } }>(
    '/api/admin/roles/:telegramId',
    async (request, reply) => {
      const auth = await authenticateAdmin(request, reply);
      if (!auth) return;
      const roles = await removeAdminRole(request.params.telegramId, BigInt(auth.telegramId));
      return { roles };
    },
  );
}
