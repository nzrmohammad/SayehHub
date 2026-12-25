import { prisma } from '@sayeh/db';

export interface LegalCaseRecordDTO {
  caseId: string;
  reportId: string;
  reportStatus: string;
  reason: string | null;
  reportedAt: string;
  messageId: string;
  messageText: string | null;
  mediaType: string;
  messageCreatedAt: string;
  senderTelegramId: string;
  senderUsername: string | null;
  senderBanned: boolean;
  auditLoggedAt: string;
}

/**
 * Generates an immutable, strictly audited legal-evidence case record ONLY for
 * Master Admin review of a formally reported message (threats, extortion, court order).
 * Never exposed to recipients or tenant bot owners.
 */
export async function accessLegalCaseRecord(
  actorTelegramId: bigint,
  reportId: string,
  justification: string,
): Promise<LegalCaseRecordDTO | null> {
  const report = await prisma.report.findUnique({
    where: { id: reportId },
    select: {
      id: true,
      status: true,
      reason: true,
      createdAt: true,
      messageId: true,
      message: {
        select: {
          text: true,
          mediaType: true,
          createdAt: true,
          sender: {
            select: {
              telegramId: true,
              username: true,
              isBanned: true,
            },
          },
        },
      },
    },
  });
  if (!report) return null;

  const audit = await prisma.auditLog.create({
    data: {
      actorId: actorTelegramId.toString(),
      action: 'LEGAL_EVIDENCE_ACCESSED',
      targetType: 'Report',
      targetId: report.id,
      metadata: {
        justification: justification.trim().slice(0, 240),
        messageId: report.messageId,
      },
    },
    select: { id: true, createdAt: true },
  });

  return {
    caseId: `CASE-${audit.id.slice(-8).toUpperCase()}`,
    reportId: report.id,
    reportStatus: report.status,
    reason: report.reason,
    reportedAt: report.createdAt.toISOString(),
    messageId: report.messageId,
    messageText: report.message.text,
    mediaType: report.message.mediaType,
    messageCreatedAt: report.message.createdAt.toISOString(),
    senderTelegramId: report.message.sender.telegramId.toString(),
    senderUsername: report.message.sender.username,
    senderBanned: report.message.sender.isBanned,
    auditLoggedAt: audit.createdAt.toISOString(),
  };
}
