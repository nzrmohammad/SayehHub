import { prisma, type MessageMediaType } from '@sayeh/db';
import { type Api, GrammyError, type InlineKeyboard } from 'grammy';
import { logger } from './logger.js';
import { recordDeliveryErrorCode } from '../services/broadcast-worker.js';

export interface MediaPayload {
  mediaType: MessageMediaType;
  text: string | null;
  telegramFileId: string | null;
}

/**
 * Safely delivers text or Telegram media and handles 403 Forbidden by marking
 * the recipient inactive instead of crashing the bot.
 */
export async function deliverTelegramMessage(input: {
  api: Api;
  targetTelegramId: bigint;
  captionHtml: string;
  media: MediaPayload;
  replyMarkup?: InlineKeyboard;
}): Promise<boolean> {
  const chatId = input.targetTelegramId.toString();
  const extra = input.replyMarkup ? { reply_markup: input.replyMarkup } : {};

  try {
    const { mediaType, telegramFileId } = input.media;
    if (mediaType === 'TEXT' || !telegramFileId) {
      await input.api.sendMessage(chatId, input.captionHtml, {
        parse_mode: 'HTML',
        ...extra,
      });
      return true;
    }

    // Telegram caps media captions at 1024 chars; send full HTML text separately if longer.
    const captionTooLong = input.captionHtml.length > 1024;
    const mediaExtra = captionTooLong
      ? {}
      : { caption: input.captionHtml, parse_mode: 'HTML' as const, ...extra };

    switch (mediaType) {
      case 'PHOTO':
        await input.api.sendPhoto(chatId, telegramFileId, mediaExtra);
        break;
      case 'VOICE':
        await input.api.sendVoice(chatId, telegramFileId, mediaExtra);
        break;
      case 'VIDEO':
        await input.api.sendVideo(chatId, telegramFileId, mediaExtra);
        break;
      case 'AUDIO':
        await input.api.sendAudio(chatId, telegramFileId, mediaExtra);
        break;
      case 'DOCUMENT':
        await input.api.sendDocument(chatId, telegramFileId, mediaExtra);
        break;
      case 'STICKER':
        await input.api.sendMessage(chatId, input.captionHtml, {
          parse_mode: 'HTML',
          ...extra,
        });
        await input.api.sendSticker(chatId, telegramFileId);
        return true;
    }
    if (captionTooLong) {
      await input.api.sendMessage(chatId, input.captionHtml, {
        parse_mode: 'HTML',
        ...extra,
      });
    }
    return true;
  } catch (err) {
    if (err instanceof GrammyError) {
      recordDeliveryErrorCode(err.error_code);
    }
    if (err instanceof GrammyError && err.error_code === 403) {
      await prisma.user
        .updateMany({
          where: { telegramId: input.targetTelegramId },
          data: { isActive: false },
        })
        .catch(() => undefined);
      return false;
    }
    logger.warn({ err, targetTelegramId: chatId }, 'Failed to deliver Telegram message');
    return false;
  }
}
