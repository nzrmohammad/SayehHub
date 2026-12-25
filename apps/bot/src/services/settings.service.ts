import { prisma, type MessageMediaType } from '@sayeh/db';
import { designTokens, type AccentThemeId, type AppLanguage } from '@sayeh/shared';
import { TtlCache } from '../lib/ttl-cache.js';

const userSettingsCache = new TtlCache<UserSettingsDTO>(30_000, 1_000);

export interface UserSettingsDTO {
  allowPhoto: boolean;
  allowVoice: boolean;
  allowVideo: boolean;
  allowSticker: boolean;
  allowAudio: boolean;
  allowDocument: boolean;
  blockLinks: boolean;
  accentTheme: AccentThemeId;
  language: AppLanguage;
  channelUsername: string | null;
  quietStartHour: number | null;
  quietEndHour: number | null;
  gateNewSenders: boolean;
  raidProtection: boolean;
  anonymizeVoice: boolean;
  autoReplyEnabled: boolean;
  autoReplyText: string | null;
}

const VALID_THEMES = new Set<string>(Object.keys(designTokens.accentThemes));

function toAccentTheme(raw: string): AccentThemeId {
  return VALID_THEMES.has(raw) ? (raw as AccentThemeId) : 'violet';
}

function toLanguage(raw: string): AppLanguage {
  return raw === 'en' ? 'en' : 'fa';
}

function mapSettings(row: {
  allowPhoto: boolean;
  allowVoice: boolean;
  allowVideo: boolean;
  allowSticker: boolean;
  allowAudio: boolean;
  allowDocument: boolean;
  blockLinks: boolean;
  accentTheme: string;
  language: string;
  channelUsername: string | null;
  quietStartHour: number | null;
  quietEndHour: number | null;
  gateNewSenders: boolean;
  raidProtection: boolean;
  anonymizeVoice: boolean;
  autoReplyEnabled: boolean;
  autoReplyText: string | null;
}): UserSettingsDTO {
  return {
    allowPhoto: row.allowPhoto,
    allowVoice: row.allowVoice,
    allowVideo: row.allowVideo,
    allowSticker: row.allowSticker,
    allowAudio: row.allowAudio,
    allowDocument: row.allowDocument,
    blockLinks: row.blockLinks,
    accentTheme: toAccentTheme(row.accentTheme),
    language: toLanguage(row.language),
    channelUsername: row.channelUsername,
    quietStartHour: row.quietStartHour,
    quietEndHour: row.quietEndHour,
    gateNewSenders: row.gateNewSenders,
    raidProtection: row.raidProtection,
    anonymizeVoice: row.anonymizeVoice,
    autoReplyEnabled: row.autoReplyEnabled,
    autoReplyText: row.autoReplyText,
  };
}

export async function getOrCreateUserSettings(userId: string): Promise<UserSettingsDTO> {
  const cached = userSettingsCache.get(userId);
  if (cached) return { ...cached };

  let row = await prisma.userSettings.findUnique({ where: { userId } });
  row ??= await prisma.userSettings.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });
  const mapped = mapSettings(row);
  userSettingsCache.set(userId, mapped);
  return { ...mapped };
}

export async function updateUserSettings(
  userId: string,
  patch: Partial<UserSettingsDTO>,
): Promise<UserSettingsDTO> {
  const normalizedChannel =
    patch.channelUsername !== undefined
      ? patch.channelUsername
        ? patch.channelUsername.trim().replace(/^@/, '')
        : null
      : undefined;

  const data = {
    ...(patch.allowPhoto !== undefined ? { allowPhoto: patch.allowPhoto } : {}),
    ...(patch.allowVoice !== undefined ? { allowVoice: patch.allowVoice } : {}),
    ...(patch.allowVideo !== undefined ? { allowVideo: patch.allowVideo } : {}),
    ...(patch.allowSticker !== undefined ? { allowSticker: patch.allowSticker } : {}),
    ...(patch.allowAudio !== undefined ? { allowAudio: patch.allowAudio } : {}),
    ...(patch.allowDocument !== undefined ? { allowDocument: patch.allowDocument } : {}),
    ...(patch.blockLinks !== undefined ? { blockLinks: patch.blockLinks } : {}),
    ...(patch.accentTheme !== undefined ? { accentTheme: patch.accentTheme } : {}),
    ...(patch.language !== undefined ? { language: patch.language } : {}),
    ...(normalizedChannel !== undefined ? { channelUsername: normalizedChannel } : {}),
    ...(patch.quietStartHour !== undefined ? { quietStartHour: patch.quietStartHour } : {}),
    ...(patch.quietEndHour !== undefined ? { quietEndHour: patch.quietEndHour } : {}),
    ...(patch.gateNewSenders !== undefined ? { gateNewSenders: patch.gateNewSenders } : {}),
    ...(patch.raidProtection !== undefined ? { raidProtection: patch.raidProtection } : {}),
    ...(patch.anonymizeVoice !== undefined ? { anonymizeVoice: patch.anonymizeVoice } : {}),
    ...(patch.autoReplyEnabled !== undefined ? { autoReplyEnabled: patch.autoReplyEnabled } : {}),
    ...(patch.autoReplyText !== undefined ? { autoReplyText: patch.autoReplyText } : {}),
  };

  const row = await prisma.userSettings.upsert({
    where: { userId },
    create: { userId, ...data },
    update: data,
  });
  const mapped = mapSettings(row);
  userSettingsCache.set(userId, mapped);
  return { ...mapped };
}

export function isMediaTypeAllowed(
  settings: UserSettingsDTO,
  mediaType: MessageMediaType,
): boolean {
  switch (mediaType) {
    case 'TEXT':
      return true;
    case 'PHOTO':
      return settings.allowPhoto;
    case 'VOICE':
      return settings.allowVoice;
    case 'VIDEO':
      return settings.allowVideo;
    case 'STICKER':
      return settings.allowSticker;
    case 'AUDIO':
      return settings.allowAudio;
    case 'DOCUMENT':
      return settings.allowDocument;
  }
}
