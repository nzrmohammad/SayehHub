import { z } from 'zod';
import { logger } from './logger.js';
import { redis } from './redis.js';

const STATE_TTL_SECONDS = 15 * 60; // 15 minutes

const pendingStateSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('send'),
    recipientId: z.string().min(1),
    shareLinkId: z.string().min(1),
    identifiedConsent: z.boolean().optional(),
  }),
  z.object({
    kind: z.literal('reply'),
    targetMessageId: z.string().min(1),
    role: z.enum(['recipient', 'sender']),
  }),
  z.object({
    kind: z.literal('edit_prompt'),
    shareLinkId: z.string().min(1),
  }),
  z.object({
    kind: z.literal('search_history'),
  }),
  z.object({
    kind: z.literal('create_link_label'),
  }),
  z.object({
    kind: z.literal('edit_link_alias'),
    shareLinkId: z.string().min(1),
  }),
  z.object({
    kind: z.literal('add_blocked_word'),
  }),
  z.object({
    kind: z.literal('admin_broadcast'),
  }),
]);

export type PendingInputState = z.infer<typeof pendingStateSchema>;

interface MemoryEntry {
  value: PendingInputState;
  expiresAt: number;
}

const memoryStates = new Map<string, MemoryEntry>();
const MAX_MEMORY_ENTRIES = 5_000;

function keyForUser(telegramId: number): string {
  return `st:u:${String(telegramId)}`;
}

export async function setPendingState(telegramId: number, state: PendingInputState): Promise<void> {
  const key = keyForUser(telegramId);
  if (redis) {
    try {
      await redis.set(key, JSON.stringify(state), 'EX', STATE_TTL_SECONDS);
      return;
    } catch (err) {
      logger.warn({ err, telegramId }, 'Failed to write pending state to Redis; using memory');
    }
  }

  const now = Date.now();
  if (memoryStates.size >= MAX_MEMORY_ENTRIES && !memoryStates.has(key)) {
    for (const [entryKey, entry] of memoryStates) {
      if (entry.expiresAt <= now) {
        memoryStates.delete(entryKey);
      }
    }
    if (memoryStates.size >= MAX_MEMORY_ENTRIES) {
      const oldestKey = memoryStates.keys().next().value;
      if (oldestKey !== undefined) {
        memoryStates.delete(oldestKey);
      }
    }
  }
  memoryStates.set(key, { value: state, expiresAt: now + STATE_TTL_SECONDS * 1000 });
}

export async function getPendingState(telegramId: number): Promise<PendingInputState | null> {
  const key = keyForUser(telegramId);
  if (redis) {
    try {
      const raw = await redis.get(key);
      if (!raw) return null;
      const parsed = pendingStateSchema.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : null;
    } catch (err) {
      logger.warn({ err, telegramId }, 'Failed to read pending state from Redis; checking memory');
    }
  }

  const entry = memoryStates.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    memoryStates.delete(key);
    return null;
  }
  return entry.value;
}

export async function clearPendingState(telegramId: number): Promise<void> {
  const key = keyForUser(telegramId);
  memoryStates.delete(key);
  if (redis) {
    try {
      await redis.del(key);
    } catch (err) {
      logger.warn({ err, telegramId }, 'Failed to clear pending state in Redis');
    }
  }
}
