import { prisma } from '@sayeh/db';
import { LIMITS, normalizeForFilter } from '@sayeh/shared';
import { TtlCache } from '../lib/ttl-cache.js';

const blockedWordsCache = new TtlCache<BlockedWordDTO[]>(60_000, 1_000);

export interface BlockedAliasDTO {
  aliasId: string;
  aliasNumber: number;
  createdAt: Date;
}

export interface BlockedWordDTO {
  id: string;
  word: string;
}

/**
 * Lists blocked anonymous senders for a recipient WITHOUT exposing senderId or username.
 */
export async function listBlockedAliasesForRecipient(
  recipientId: string,
): Promise<BlockedAliasDTO[]> {
  const blocks = await prisma.block.findMany({
    where: { blockerId: recipientId },
    orderBy: { createdAt: 'desc' },
    select: { blockedId: true, createdAt: true },
  });
  if (blocks.length === 0) return [];

  const aliases = await prisma.anonymousAlias.findMany({
    where: {
      recipientId,
      senderId: { in: blocks.map((b) => b.blockedId) },
    },
    select: { id: true, senderId: true, aliasNumber: true },
  });
  const aliasBySender = new Map(aliases.map((a) => [a.senderId, a]));

  const results: BlockedAliasDTO[] = [];
  for (const block of blocks) {
    const alias = aliasBySender.get(block.blockedId);
    if (alias) {
      results.push({
        aliasId: alias.id,
        aliasNumber: alias.aliasNumber,
        createdAt: block.createdAt,
      });
    }
  }
  return results;
}

export async function listBlockedWords(userId: string): Promise<BlockedWordDTO[]> {
  const cached = blockedWordsCache.get(userId);
  if (cached) return cached;
  const rows = await prisma.blockedWord.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    select: { id: true, word: true },
  });
  blockedWordsCache.set(userId, rows);
  return rows;
}

export async function addBlockedWord(
  userId: string,
  rawWord: string,
): Promise<
  { ok: true; word: BlockedWordDTO } | { ok: false; reason: 'invalid' | 'limit' | 'duplicate' }
> {
  const normalized = normalizeForFilter(rawWord);
  if (normalized.length === 0 || normalized.length > LIMITS.MAX_BLOCKED_WORD_LENGTH) {
    return { ok: false, reason: 'invalid' };
  }

  const count = await prisma.blockedWord.count({ where: { userId } });
  if (count >= LIMITS.MAX_BLOCKED_WORDS_PER_USER) {
    return { ok: false, reason: 'limit' };
  }

  const existing = await prisma.blockedWord.findUnique({
    where: { userId_word: { userId, word: normalized } },
    select: { id: true },
  });
  if (existing) {
    return { ok: false, reason: 'duplicate' };
  }

  const created = await prisma.blockedWord.create({
    data: { userId, word: normalized },
    select: { id: true, word: true },
  });
  blockedWordsCache.delete(userId);
  return { ok: true, word: created };
}

export async function deleteBlockedWord(userId: string, wordId: string): Promise<boolean> {
  const res = await prisma.blockedWord.deleteMany({
    where: { id: wordId, userId },
  });
  if (res.count > 0) {
    blockedWordsCache.delete(userId);
  }
  return res.count > 0;
}

export async function containsBlockedWord(
  recipientId: string,
  text: string | null,
): Promise<boolean> {
  if (!text) return false;
  const normalizedText = normalizeForFilter(text);
  if (!normalizedText) return false;

  const words = await listBlockedWords(recipientId);
  return words.some((entry) => entry.word.length > 0 && normalizedText.includes(entry.word));
}
