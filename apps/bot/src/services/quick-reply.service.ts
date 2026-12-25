import { prisma } from '@sayeh/db';

const MAX_QUICK_REPLIES = 8;

export interface QuickReplyDTO {
  id: string;
  text: string;
}

export async function listQuickReplies(userId: string): Promise<QuickReplyDTO[]> {
  return prisma.quickReply.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    select: { id: true, text: true },
  });
}

export async function addQuickReply(
  userId: string,
  rawText: string,
): Promise<{ ok: true; item: QuickReplyDTO } | { ok: false; reason: 'limit' | 'invalid' }> {
  const text = rawText.trim();
  if (text.length === 0 || text.length > 160) {
    return { ok: false, reason: 'invalid' };
  }
  const count = await prisma.quickReply.count({ where: { userId } });
  if (count >= MAX_QUICK_REPLIES) {
    return { ok: false, reason: 'limit' };
  }
  const item = await prisma.quickReply.create({
    data: { userId, text },
    select: { id: true, text: true },
  });
  return { ok: true, item };
}

export async function deleteQuickReply(userId: string, id: string): Promise<boolean> {
  const res = await prisma.quickReply.deleteMany({ where: { id, userId } });
  return res.count > 0;
}
