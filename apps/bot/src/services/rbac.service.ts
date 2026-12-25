import { prisma } from '@sayeh/db';

export type AdminRole = 'SUPER_ADMIN' | 'MODERATOR' | 'SUPPORT' | 'FINANCE';

export interface AdminRoleAssignment {
  telegramId: string;
  role: AdminRole;
  label: string;
}

const RBAC_KEY = 'admin_roles';

export async function listAdminRoles(): Promise<AdminRoleAssignment[]> {
  const row = await prisma.appConfig.findUnique({ where: { key: RBAC_KEY } });
  const raw = row?.value as { items?: unknown } | null;
  if (!Array.isArray(raw?.items)) return [];
  return raw.items.filter(
    (x): x is AdminRoleAssignment =>
      typeof x === 'object' &&
      x !== null &&
      typeof (x as AdminRoleAssignment).telegramId === 'string' &&
      typeof (x as AdminRoleAssignment).role === 'string',
  );
}

export async function upsertAdminRole(
  entry: AdminRoleAssignment,
  actorTelegramId: bigint,
): Promise<AdminRoleAssignment[]> {
  const list = await listAdminRoles();
  const next = [
    ...list.filter((r) => r.telegramId !== entry.telegramId.trim()),
    { ...entry, telegramId: entry.telegramId.trim() },
  ];
  const payload = {
    items: next.map((r) => ({ telegramId: r.telegramId, role: r.role, label: r.label })),
  };
  await prisma.$transaction([
    prisma.appConfig.upsert({
      where: { key: RBAC_KEY },
      create: { key: RBAC_KEY, value: payload },
      update: { value: payload },
    }),
    prisma.auditLog.create({
      data: {
        actorId: actorTelegramId.toString(),
        action: 'ADMIN_ROLE_UPDATED',
        targetType: 'AppConfig',
        targetId: entry.telegramId.trim(),
        metadata: { role: entry.role },
      },
    }),
  ]);
  return next;
}

export async function removeAdminRole(
  telegramId: string,
  actorTelegramId: bigint,
): Promise<AdminRoleAssignment[]> {
  const list = await listAdminRoles();
  const next = list.filter((r) => r.telegramId !== telegramId.trim());
  const payload = {
    items: next.map((r) => ({ telegramId: r.telegramId, role: r.role, label: r.label })),
  };
  await prisma.$transaction([
    prisma.appConfig.upsert({
      where: { key: RBAC_KEY },
      create: { key: RBAC_KEY, value: payload },
      update: { value: payload },
    }),
    prisma.auditLog.create({
      data: {
        actorId: actorTelegramId.toString(),
        action: 'ADMIN_ROLE_REMOVED',
        targetType: 'AppConfig',
        targetId: telegramId.trim(),
      },
    }),
  ]);
  return next;
}
