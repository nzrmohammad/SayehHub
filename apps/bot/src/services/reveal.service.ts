import { prisma } from '@sayeh/db';

/**
 * Consent-based identity reveal requests.
 * Sender identity is ONLY returned when the sender explicitly approves.
 */
export async function createRevealRequest(
  requesterId: string,
  messageId: string,
): Promise<
  | { ok: true; requestId: string; senderTelegramId: bigint; snippet: string }
  | { ok: false; reason: 'not_found' | 'already_revealed' | 'duplicate' }
> {
  const msg = await prisma.message.findFirst({
    where: { id: messageId, recipientId: requesterId, deletedAt: null },
    select: {
      id: true,
      text: true,
      mediaType: true,
      identityMode: true,
      sender: { select: { telegramId: true } },
    },
  });
  if (!msg) return { ok: false, reason: 'not_found' };
  if (msg.identityMode === 'REVEALED') return { ok: false, reason: 'already_revealed' };

  const existing = await prisma.revealRequest.findUnique({
    where: { messageId_requesterId: { messageId: msg.id, requesterId } },
    select: { id: true },
  });
  if (existing) return { ok: false, reason: 'duplicate' };

  const created = await prisma.$transaction(async (tx) => {
    const req = await tx.revealRequest.create({
      data: { messageId: msg.id, requesterId },
      select: { id: true },
    });
    await tx.message.update({
      where: { id: msg.id },
      data: { identityMode: 'REVEAL_REQUESTED' },
    });
    return req;
  });

  const snippet = msg.text ? msg.text.slice(0, 100) : `[${msg.mediaType}]`;
  return {
    ok: true,
    requestId: created.id,
    senderTelegramId: msg.sender.telegramId,
    snippet,
  };
}

export async function respondRevealRequest(input: {
  senderUserId: string;
  requestId: string;
  approve: boolean;
}): Promise<
  | {
      ok: true;
      approved: boolean;
      requesterTelegramId: bigint;
      revealedIdentity?: { firstName: string | null; username: string | null };
    }
  | { ok: false; reason: 'not_found' | 'already_handled' }
> {
  const req = await prisma.revealRequest.findUnique({
    where: { id: input.requestId },
    select: {
      id: true,
      status: true,
      messageId: true,
      requester: { select: { telegramId: true } },
      message: {
        select: {
          senderId: true,
          sender: { select: { firstName: true, username: true } },
        },
      },
    },
  });

  if (req?.message.senderId !== input.senderUserId) {
    return { ok: false, reason: 'not_found' };
  }
  if (req.status !== 'PENDING') {
    return { ok: false, reason: 'already_handled' };
  }

  const claimed = await prisma.$transaction(async (tx) => {
    const upd = await tx.revealRequest.updateMany({
      where: { id: req.id, status: 'PENDING' },
      data: {
        status: input.approve ? 'APPROVED' : 'DECLINED',
        respondedAt: new Date(),
      },
    });
    if (upd.count === 0) return false;

    await tx.message.update({
      where: { id: req.messageId },
      data: { identityMode: input.approve ? 'REVEALED' : 'ANONYMOUS' },
    });
    return true;
  });

  if (!claimed) {
    return { ok: false, reason: 'already_handled' };
  }

  if (input.approve) {
    return {
      ok: true,
      approved: true,
      requesterTelegramId: req.requester.telegramId,
      revealedIdentity: {
        firstName: req.message.sender.firstName,
        username: req.message.sender.username,
      },
    };
  }

  return {
    ok: true,
    approved: false,
    requesterTelegramId: req.requester.telegramId,
  };
}
