import { randomBytes } from 'node:crypto';
import { Prisma, prisma } from '@sayeh/db';

export interface PollOptionDTO {
  id: string;
  label: string;
  voteCount: number;
}

export interface PollDTO {
  id: string;
  code: string;
  question: string;
  isActive: boolean;
  totalVotes: number;
  options: PollOptionDTO[];
  createdAt: Date;
}

const MAX_POLLS_PER_USER = 10;

function mapPoll(row: {
  id: string;
  code: string;
  question: string;
  isActive: boolean;
  createdAt: Date;
  options: PollOptionDTO[];
}): PollDTO {
  return {
    id: row.id,
    code: row.code,
    question: row.question,
    isActive: row.isActive,
    createdAt: row.createdAt,
    options: row.options,
    totalVotes: row.options.reduce((sum, o) => sum + o.voteCount, 0),
  };
}

export async function listUserPolls(userId: string): Promise<PollDTO[]> {
  const rows = await prisma.poll.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    include: {
      options: { orderBy: { id: 'asc' }, select: { id: true, label: true, voteCount: true } },
    },
  });
  return rows.map(mapPoll);
}

export async function createPoll(input: {
  userId: string;
  question: string;
  options: string[];
}): Promise<{ ok: true; poll: PollDTO } | { ok: false; reason: 'limit' | 'invalid' }> {
  const cleanOptions = input.options.map((o) => o.trim()).filter((o) => o.length > 0);
  if (cleanOptions.length < 2 || cleanOptions.length > 4) {
    return { ok: false, reason: 'invalid' };
  }

  const count = await prisma.poll.count({ where: { userId: input.userId } });
  if (count >= MAX_POLLS_PER_USER) {
    return { ok: false, reason: 'limit' };
  }

  const code = `poll_${randomBytes(5).toString('base64url').slice(0, 8)}`;
  const created = await prisma.poll.create({
    data: {
      userId: input.userId,
      code,
      question: input.question.trim(),
      options: { create: cleanOptions.map((label) => ({ label })) },
    },
    include: {
      options: { orderBy: { id: 'asc' }, select: { id: true, label: true, voteCount: true } },
    },
  });

  return { ok: true, poll: mapPoll(created) };
}

export async function deletePoll(userId: string, pollId: string): Promise<boolean> {
  const res = await prisma.poll.deleteMany({ where: { id: pollId, userId } });
  return res.count > 0;
}

export async function findPollByCode(code: string): Promise<PollDTO | null> {
  const row = await prisma.poll.findUnique({
    where: { code },
    include: {
      options: { orderBy: { id: 'asc' }, select: { id: true, label: true, voteCount: true } },
    },
  });
  if (!row?.isActive) return null;
  return mapPoll(row);
}

export async function castAnonymousPollVote(
  voterId: string,
  optionId: string,
): Promise<{ ok: true; label: string } | { ok: false; reason: 'not_found' | 'already_voted' }> {
  const option = await prisma.pollOption.findUnique({
    where: { id: optionId },
    select: { id: true, label: true, pollId: true, poll: { select: { isActive: true } } },
  });
  if (!option?.poll.isActive) return { ok: false, reason: 'not_found' };

  const existing = await prisma.pollVote.findUnique({
    where: { pollId_voterId: { pollId: option.pollId, voterId } },
    select: { id: true },
  });
  if (existing) return { ok: false, reason: 'already_voted' };

  try {
    await prisma.$transaction([
      prisma.pollVote.create({
        data: { pollId: option.pollId, optionId: option.id, voterId },
      }),
      prisma.pollOption.update({
        where: { id: option.id },
        data: { voteCount: { increment: 1 } },
      }),
    ]);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return { ok: false, reason: 'already_voted' };
    }
    throw err;
  }
  return { ok: true, label: option.label };
}
