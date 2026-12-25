import { prisma } from '@sayeh/db';
import { escapeHtml } from '@sayeh/shared';
import type { FastifyInstance } from 'fastify';
import type { Bot } from 'grammy';
import { env } from '../../config/env.js';
import { logEventToTopic } from '../../services/topic-logger.service.js';
import { processBankSmsWebhook } from '../../services/payment-gateway.service.js';
import { dispatchTenantUpdate } from '../../services/tenant-dispatcher.service.js';
import { smsWebhookSchema } from './route-helpers.js';

export function registerPublicRoutes(server: FastifyInstance, bot: Bot): void {
  server.get<{ Params: { code: string } }>('/u/:code', async (request, reply) => {
    const link = await prisma.shareLink.findUnique({
      where: { code: request.params.code },
      select: {
        user: {
          select: {
            firstName: true,
            shareLinks: {
              where: { isActive: true },
              orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
              take: 8,
              select: { code: true, label: true, prompt: true },
            },
            polls: {
              where: { isActive: true },
              orderBy: { createdAt: 'desc' },
              take: 4,
              select: { code: true, question: true },
            },
          },
        },
      },
    });
    if (!link) return reply.code(404).type('text/html; charset=utf-8').send('<h1>پیدا نشد</h1>');

    const cards = [
      ...link.user.shareLinks.map(
        (l) =>
          `<a class="card" href="https://t.me/${escapeHtml(env.BOT_USERNAME)}?start=${escapeHtml(l.code)}"><strong>${escapeHtml(l.label ?? 'ارسال پیام در سایه')}</strong><span>${escapeHtml(l.prompt)}</span></a>`,
      ),
      ...link.user.polls.map(
        (p) =>
          `<a class="card poll" href="https://t.me/${escapeHtml(env.BOT_USERNAME)}?start=${escapeHtml(p.code)}"><strong>📊 ${escapeHtml(p.question)}</strong><span>ثبت رأی ناشناس</span></a>`,
      ),
    ].join('');

    const html = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${escapeHtml(link.user.firstName ?? 'سایه')}</title><style>body{margin:0;padding:32px 16px;background:#0b0d12;color:#f3f5f9;font-family:Tahoma,sans-serif;min-height:100vh}.wrap{max-width:440px;margin:0 auto;display:flex;flex-direction:column;gap:12px}h1{margin:0;text-align:center;font-size:22px}.sub{margin:0 0 12px;text-align:center;color:#a3aec2;font-size:13px}.card{display:flex;flex-direction:column;gap:6px;padding:16px;border-radius:16px;background:rgba(20,24,36,.85);border:1px solid rgba(255,255,255,.14);color:#f3f5f9;text-decoration:none}.card span{font-size:12px;color:#a3aec2}.poll{border-color:rgba(45,212,191,.4)}</style></head><body><main class="wrap"><h1>${escapeHtml(link.user.firstName ?? 'سایه')}</h1><p class="sub">یک لینک را انتخاب کن و پیام بفرست</p>${cards}</main></body></html>`;
    return reply.type('text/html; charset=utf-8').send(html);
  });

  server.post('/api/webhooks/card-sms', async (request, reply) => {
    const secretHeader = request.headers['x-sms-secret'];
    const secret = typeof secretHeader === 'string' ? secretHeader : '';
    const parsed = smsWebhookSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'INVALID_BODY' });
    const res = await processBankSmsWebhook(parsed.data.text, secret);
    if (!res.ok) return reply.code(403).send({ error: res.reason });
    if (res.matched) {
      void logEventToTopic(bot, 'payments', '💳 واریز کارت به کارت تایید شد', [
        `سفارش: ${res.orderCode ?? ''}`,
        `مبلغ یکتا: ${String(res.amountToman)} تومان`,
        `اعتبار شارژشده: ${String(res.credited)}`,
      ]);
    }
    return res;
  });

  server.post<{ Params: { tenantId: string } }>(
    '/telegram/webhook/:tenantId',
    async (request, reply) => {
      const secretHeader = request.headers['x-telegram-bot-api-secret-token'];
      const secret = typeof secretHeader === 'string' ? secretHeader : '';
      const res = await dispatchTenantUpdate(request.params.tenantId, secret, request.body);
      if (!res.ok) {
        const status =
          res.reason === 'invalid_update' ? 400 : res.reason === 'forbidden' ? 403 : 500;
        return reply.code(status).send({ error: res.reason.toUpperCase() });
      }
      return { ok: true };
    },
  );
}
