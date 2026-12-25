import { LIMITS } from '@sayeh/shared';
import type { FastifyInstance } from 'fastify';
import { env } from '../../config/env.js';
import { getShareLinkReport } from '../../services/link-report.service.js';
import {
  createAdditionalShareLink,
  deleteShareLink,
  listUserShareLinks,
  toggleShareLinkActive,
  updateShareLinkAlias,
  updateShareLinkLimits,
} from '../../services/link.service.js';
import {
  addBlockedWord,
  deleteBlockedWord,
  listBlockedAliasesForRecipient,
  listBlockedWords,
} from '../../services/moderation.service.js';
import { getReferralSummary } from '../../services/referral.service.js';
import { getOrCreateUserSettings, updateUserSettings } from '../../services/settings.service.js';
import { toggleAcceptsMessages, updateShareLinkPrompt } from '../../services/user.service.js';

import {
  authenticate,
  createLinkSchema,
  patchLinkSchema,
  userSettingsPatchSchema,
  addWordSchema,
} from './route-helpers.js';

export function registerUserLinkRoutes(server: FastifyInstance): void {
  server.get('/api/links', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const [links, ref] = await Promise.all([
      listUserShareLinks(auth.user.id),
      getReferralSummary(auth.user.id),
    ]);
    return {
      links,
      botUsername: env.BOT_USERNAME,
      maxLinks: LIMITS.MAX_LINKS_PER_USER + ref.bonusLinkSlots,
    };
  });

  server.post('/api/links', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const parsed = createLinkSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'INVALID_BODY' });
    }
    const created = await createAdditionalShareLink(auth.user.id, parsed.data.label);
    if (!created.ok) {
      return reply.code(409).send({ error: 'LIMIT_REACHED' });
    }
    return reply.code(201).send({ link: created.link });
  });

  server.patch<{ Params: { id: string } }>('/api/links/:id', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const parsed = patchLinkSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'INVALID_BODY' });
    }

    const result: { ok?: boolean; isActive?: boolean; code?: string } = {};
    let updatedAny = false;

    if (parsed.data.toggleActive) {
      const isActive = await toggleShareLinkActive(auth.user.id, request.params.id);
      if (isActive === null) return reply.code(404).send({ error: 'NOT_FOUND' });
      result.isActive = isActive;
      updatedAny = true;
    }
    if (parsed.data.prompt) {
      const ok = await updateShareLinkPrompt(auth.user.id, request.params.id, parsed.data.prompt);
      if (!ok) return reply.code(404).send({ error: 'NOT_FOUND' });
      result.ok = true;
      updatedAny = true;
    }
    if (parsed.data.alias) {
      const res = await updateShareLinkAlias(auth.user.id, request.params.id, parsed.data.alias);
      if (!res.ok) {
        const status = res.reason === 'taken' ? 409 : res.reason === 'not_found' ? 404 : 400;
        return reply.code(status).send({ error: res.reason.toUpperCase() });
      }
      result.code = res.code;
      updatedAny = true;
    }
    if (parsed.data.expiresInHours !== undefined || parsed.data.maxMessages !== undefined) {
      const ok = await updateShareLinkLimits(auth.user.id, request.params.id, {
        expiresInHours: parsed.data.expiresInHours,
        maxMessages: parsed.data.maxMessages,
      });
      if (!ok) return reply.code(404).send({ error: 'NOT_FOUND' });
      result.ok = true;
      updatedAny = true;
    }
    if (!updatedAny) {
      return reply.code(400).send({ error: 'NO_UPDATE' });
    }
    return result;
  });

  server.get<{ Params: { id: string } }>('/api/links/:id/report', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const report = await getShareLinkReport(auth.user.id, request.params.id);
    if (!report) return reply.code(404).send({ error: 'NOT_FOUND' });
    return { report };
  });

  server.delete<{ Params: { id: string } }>('/api/links/:id', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const deleted = await deleteShareLink(auth.user.id, request.params.id);
    if (!deleted) {
      return reply.code(404).send({ error: 'NOT_FOUND_OR_DEFAULT' });
    }
    return { ok: true };
  });

  // ── Settings & Moderation ───────────────────────────────────────────────
  server.post('/api/settings/toggle-accept', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const acceptsMessages = await toggleAcceptsMessages(auth.user.id);
    return { acceptsMessages };
  });

  server.get('/api/settings/media', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const settings = await getOrCreateUserSettings(auth.user.id);
    return { settings };
  });

  server.patch('/api/settings/media', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const parsed = userSettingsPatchSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'INVALID_BODY' });
    }
    const patch = parsed.data;
    const settings = await updateUserSettings(auth.user.id, patch);
    return { settings };
  });

  server.get('/api/moderation/blocked', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const blocked = await listBlockedAliasesForRecipient(auth.user.id);
    return { blocked };
  });

  server.get('/api/moderation/words', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const words = await listBlockedWords(auth.user.id);
    return { words, maxWords: LIMITS.MAX_BLOCKED_WORDS_PER_USER };
  });

  server.post('/api/moderation/words', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const parsed = addWordSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'INVALID_BODY' });
    }
    const res = await addBlockedWord(auth.user.id, parsed.data.word);
    if (!res.ok) {
      const status = res.reason === 'invalid' ? 400 : 409;
      return reply.code(status).send({ error: res.reason.toUpperCase() });
    }
    return reply.code(201).send({ word: res.word });
  });

  server.delete<{ Params: { id: string } }>('/api/moderation/words/:id', async (request, reply) => {
    const auth = await authenticate(request, reply);
    if (!auth) return;
    const deleted = await deleteBlockedWord(auth.user.id, request.params.id);
    if (!deleted) return reply.code(404).send({ error: 'NOT_FOUND' });
    return { ok: true };
  });

  // ── Admin Panel ─────────────────────────────────────────────────────────
}
