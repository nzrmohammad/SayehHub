import { prisma, type TicketStatus } from '@sayeh/db';

export interface SupportTicketDTO {
  id: string;
  userId: string;
  userLabel: string;
  subject: string;
  message: string;
  reply: string | null;
  status: TicketStatus;
  createdAt: string;
  updatedAt: string;
}

function mapTicket(row: {
  id: string;
  userId: string;
  subject: string;
  message: string;
  reply: string | null;
  status: TicketStatus;
  createdAt: Date;
  updatedAt: Date;
  user?: { firstName: string | null; username: string | null; telegramId: bigint };
}): SupportTicketDTO {
  const userLabel = row.user
    ? (row.user.firstName ??
      (row.user.username ? `@${row.user.username}` : row.user.telegramId.toString()))
    : row.userId;
  return {
    id: row.id,
    userId: row.userId,
    userLabel,
    subject: row.subject,
    message: row.message,
    reply: row.reply,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function createSupportTicket(input: {
  userId: string;
  subject: string;
  message: string;
}): Promise<SupportTicketDTO> {
  const created = await prisma.supportTicket.create({
    data: {
      userId: input.userId,
      subject: input.subject.trim(),
      message: input.message.trim(),
    },
  });
  return mapTicket(created);
}

export async function listUserTickets(userId: string): Promise<SupportTicketDTO[]> {
  const rows = await prisma.supportTicket.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });
  return rows.map(mapTicket);
}

export async function listAdminTickets(
  status: TicketStatus | 'ALL' = 'ALL',
): Promise<SupportTicketDTO[]> {
  const rows = await prisma.supportTicket.findMany({
    where: status === 'ALL' ? {} : { status },
    orderBy: { createdAt: 'desc' },
    take: 40,
    include: {
      user: { select: { firstName: true, username: true, telegramId: true } },
    },
  });
  return rows.map(mapTicket);
}

export async function replySupportTicket(
  ticketId: string,
  replyText: string,
  close = false,
): Promise<SupportTicketDTO | null> {
  const existing = await prisma.supportTicket.findUnique({ where: { id: ticketId } });
  if (!existing) return null;
  const updated = await prisma.supportTicket.update({
    where: { id: ticketId },
    data: {
      reply: replyText.trim(),
      status: close ? 'CLOSED' : 'ANSWERED',
    },
    include: {
      user: { select: { firstName: true, username: true, telegramId: true } },
    },
  });
  return mapTicket(updated);
}
